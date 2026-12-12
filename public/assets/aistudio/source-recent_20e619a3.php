<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Control Center button: read what ALL source sites published in the last N days
 * (movies, series, anime) so the Control Center can import them one by one.
 */

/** Recent post titles of ONE source site (REST API first, RSS fallback). Returns array of titles or WP_Error. */
function imwbd_sr_api( $base, $since ) {
	$titles = array(); $ok = false;
	for ( $page = 1; $page <= 6; $page++ ) {
		$url  = add_query_arg( array( 'per_page' => 100, 'page' => $page, 'after' => gmdate( 'Y-m-d\TH:i:s', $since ), '_fields' => 'title,date_gmt,link' ), $base . 'wp-json/wp/v2/posts' );
		$body = imwbd_fj_get( $url );
		if ( is_wp_error( $body ) ) { break; }
		$j = json_decode( $body, true );
		if ( ! is_array( $j ) ) { break; }
		$ok = true;
		foreach ( $j as $p ) {
			if ( ! empty( $p['title']['rendered'] ) ) { $titles[] = array( 't' => html_entity_decode( wp_strip_all_tags( $p['title']['rendered'] ), ENT_QUOTES, 'UTF-8' ), 'u' => isset( $p['link'] ) ? esc_url_raw( $p['link'] ) : '' ); }
		}
		if ( count( $j ) < 100 ) { break; }
	}
	if ( $ok && $titles ) { return $titles; }
	for ( $page = 1; $page <= 8; $page++ ) {
		$body = imwbd_fj_get( $base . 'feed/?paged=' . $page );
		if ( is_wp_error( $body ) ) { if ( $page === 1 ) { return $body; } break; }
		if ( ! preg_match_all( '~<item>(.*?)</item>~s', $body, $m ) || ! $m[1] ) { break; }
		$old = false;
		foreach ( $m[1] as $it ) {
			$ts = preg_match( '~<pubDate>(.*?)</pubDate>~s', $it, $d ) ? strtotime( $d[1] ) : time();
			if ( $ts < $since ) { $old = true; continue; }
			if ( preg_match( '~<title>(.*?)</title>~s', $it, $t ) ) {
				$lk = preg_match( '~<link>(.*?)</link>~s', $it, $lm ) ? esc_url_raw( trim( preg_replace( '~^<!\[CDATA\[|\]\]>$~', '', trim( $lm[1] ) ) ) ) : '';
				$titles[] = array( 't' => html_entity_decode( wp_strip_all_tags( trim( preg_replace( '~^<!\[CDATA\[|\]\]>$~', '', trim( $t[1] ) ) ) ), ENT_QUOTES, 'UTF-8' ), 'u' => $lk );
			}
		}
		if ( $old ) { break; }
	}
	return $titles;
}


/** Last resort: read the titles straight from the site's HTML (home page + page 2). Uses <time datetime> when present. */
function imwbd_sr_html( $base, $since ) {
	$titles = array();
	foreach ( array( $base, $base . 'page/2/' ) as $u ) {
		$body = imwbd_fj_get( $u );
		if ( is_wp_error( $body ) ) { if ( ! $titles ) { return $body; } break; }
		$d = imwbd_fj_dom( $body );
		if ( ! $d ) { break; }
		$x = new DOMXPath( $d );
		$seen = array();
		foreach ( $x->query( '//h1/a|//h2/a|//h3/a|//h4/a|//*[contains(@class,"title")]/a' ) as $a ) {
			$t = trim( preg_replace( '/\s+/', ' ', $a->textContent ) );
			if ( strlen( $t ) < 4 || isset( $seen[ $t ] ) ) { continue; }
			$seen[ $t ] = 1;
			$ts = 0;
			for ( $n = $a->parentNode, $i = 0; $n && $i < 4 && ! $ts; $n = $n->parentNode, $i++ ) {
				$tm = $x->query( './/time[@datetime]', $n );
				if ( $tm->length ) { $ts = (int) strtotime( $tm->item( 0 )->getAttribute( 'datetime' ) ); }
			}
			if ( $ts && $ts < $since ) { continue; }
			$href = trim( (string) $a->getAttribute( 'href' ) );
			if ( $href !== '' && ! preg_match( '~^https?://~i', $href ) ) { $href = ( strpos( $href, '//' ) === 0 ? 'https:' : untrailingslashit( $base ) . '/' . ltrim( $href, '/' ) ); }
			$titles[] = array( 't' => $t, 'u' => esc_url_raw( $href ) );
		}
	}
	return $titles;
}

function imwbd_sr_one( $base, $since, &$how = '' ) {
	$t = imwbd_sr_api( $base, $since );
	if ( ! is_wp_error( $t ) && $t ) { $how = 'api/feed'; return $t; }
	$h = imwbd_sr_html( $base, $since );
	if ( ! is_wp_error( $h ) && $h ) { $how = 'html'; return $h; }
	$how = 'none';
	if ( is_wp_error( $h ) ) { return $h; }
	return is_wp_error( $t ) ? $t : array();
}

/** All sources, last N days. Returns array of array( ref, type, anime, src ) or WP_Error. */
function imwbd_sr_fetch( $days = 3, &$notes = array() ) {
	$srcs = imwbd_fj_sources();
	if ( ! $srcs ) { return new WP_Error( 'imwbd_sr', 'Link source URL is empty (IMWBD > Options).' ); }
	$since = time() - max( 1, min( 30, (int) $days ) ) * DAY_IN_SECONDS;
	$out = array(); $seen = array(); $errs = array(); $got = false;
	foreach ( $srcs as $s ) {
		$how = '';
		$titles = imwbd_sr_one( $s[0], $since, $how );
		if ( is_wp_error( $titles ) ) { $errs[] = $s[0] . ': ' . $titles->get_error_message(); $notes[] = $s[0] . ' - ' . $titles->get_error_message(); continue; }
		$notes[] = $s[0] . ' - ' . count( $titles ) . ' posts (' . $how . ')';
		$got = true;
		$src_anime = ! empty( $s[2] );
		foreach ( $titles as $tt ) {
			$purl = is_array( $tt ) && ! empty( $tt['u'] ) ? $tt['u'] : '';
			$t = trim( is_array( $tt ) ? $tt['t'] : $tt );
			$tv = preg_match( '~\b(season|s\d{1,2}\s?e\d{1,3}|s\d{1,2}\b|episode|ep\s?\d+|web series|complete series|all episodes)\b~i', $t, $sm, PREG_OFFSET_CAPTURE );
			if ( $tv ) {
				$name = trim( substr( $t, 0, $sm[0][1] ), " \t-–|:([" );
				$ref  = $name;                                   // no year: a later season's year would not match TMDB
				$type = 'tvshows';
			} elseif ( preg_match( '~^(.+?)\s*[\(\[]?\b((?:19|20)\d{2})\b~u', $t, $m ) && trim( $m[1] ) !== '' ) {
				$ref  = trim( $m[1], " \t-–|:([" ) . ' (' . $m[2] . ')';
				$type = 'movies';
			} else {
				$ref  = trim( preg_replace( '~\b(dual audio|hindi|bangla|english|web-?dl|webrip|blu-?ray|hdrip|hdtc|480p|720p|1080p|2160p|download|full movie|x264|x265|hevc)\b.*$~i', '', $t ) );
				$type = 'movies';
			}
			if ( $ref === '' ) { continue; }
			$k = $type . '|' . strtolower( $ref );
			if ( isset( $seen[ $k ] ) ) { continue; }
			$seen[ $k ] = 1;
			$out[] = array( 'ref' => $ref, 'type' => $type, 'anime' => ( $src_anime || preg_match( '~\banime\b~i', $t ) ) ? 1 : 0, 'src' => $t, 'url' => $purl );
		}
	}
	if ( ! $got ) { return new WP_Error( 'imwbd_sr', 'Could not read any source site. ' . implode( ' | ', $errs ) ); }
	return $out;
}


/** Read what a source post page knows about the title: poster, story, rating, runtime, director, cast, language, genres, screenshots. */
function imwbd_sr_scrape( $url ) {
	$o = array();
	if ( ! preg_match( '~^https?://~i', (string) $url ) ) { return $o; }
	$html = imwbd_fj_get( $url );
	if ( is_wp_error( $html ) || $html === '' ) { return $o; }
	$d = imwbd_fj_dom( $html );
	if ( ! $d ) { return $o; }
	$x    = new DOMXPath( $d );
	$host = wp_parse_url( $url );
	$abs  = function ( $u ) use ( $host ) {
		$u = trim( html_entity_decode( (string) $u ) );
		if ( $u === '' || strpos( $u, 'data:' ) === 0 ) { return ''; }
		if ( strpos( $u, '//' ) === 0 ) { return 'https:' . $u; }
		if ( preg_match( '~^https?://~i', $u ) ) { return $u; }
		return $host['scheme'] . '://' . $host['host'] . '/' . ltrim( $u, '/' );
	};
	$src = function ( $n ) { foreach ( array( 'data-src', 'data-lazy-src', 'data-original', 'src' ) as $a ) { $v = $n->getAttribute( $a ); if ( $v && strpos( $v, 'data:' ) !== 0 ) { return $v; } } return ''; };
	$meta = function ( $names ) use ( $x ) {
		foreach ( (array) $names as $n ) { $q = $x->query( '//meta[@property="' . $n . '" or @name="' . $n . '"]/@content' ); if ( $q->length && trim( $q->item( 0 )->nodeValue ) !== '' ) { return trim( $q->item( 0 )->nodeValue ); } }
		return '';
	};

	// poster
	$poster = '';
	foreach ( array( '//*[contains(@class,"poster")]//img', '//*[contains(@class,"sheader")]//img', '//img[contains(@class,"wp-post-image")]' ) as $q ) {
		$n = $x->query( $q );
		if ( $n->length ) { $poster = $abs( $src( $n->item( 0 ) ) ); if ( $poster ) { break; } }
	}
	if ( ! $poster ) { $poster = $abs( $meta( array( 'og:image', 'twitter:image' ) ) ); }
	if ( $poster ) { $o['poster'] = $poster; }

	// story: first real paragraph of the post (not the "download ... 720p" promo lines)
	$ov = '';
	foreach ( $x->query( '//*[contains(@class,"wp-content") or contains(@class,"entry-content") or contains(@class,"post-content") or contains(@class,"entry")]//p' ) as $pn ) {
		$t = trim( preg_replace( '~\s+~u', ' ', $pn->textContent ) );
		if ( mb_strlen( $t ) >= 80 && ! preg_match( '~download|480p|720p|1080p|telegram|join us|click here|watch online|dual audio~i', $t ) ) { $ov = $t; break; }
	}
	if ( $ov === '' ) { $md = $meta( array( 'og:description', 'description' ) ); if ( $md !== '' && ! preg_match( '~download|480p|720p|1080p|watch online~i', $md ) ) { $ov = $md; } }
	if ( $ov !== '' ) { $o['overview'] = mb_substr( $ov, 0, 1200 ); }

	// "Label: value" facts (any theme: lines of text, plus DooPlay style custom fields)
	$kv = array();
	foreach ( $x->query( '//*[contains(@class,"custom_fields")]' ) as $cf ) {
		$lab = $x->query( './/b', $cf ); $val = $x->query( './/*[contains(@class,"valor")]', $cf );
		if ( $lab->length && $val->length ) { $kv[ strtolower( trim( $lab->item( 0 )->textContent, " :\t\n" ) ) ] = trim( preg_replace( '~\s+~u', ' ', $val->item( 0 )->textContent ) ); }
	}
	$clean = preg_replace( '~<(script|style|noscript)\b.*?</\1>~is', ' ', $html );
	$clean = preg_replace( '~<br\s*/?>|</(p|div|li|tr|h[1-6]|td|dt|dd)>~i', "\n", $clean );
	foreach ( preg_split( '~\R~', html_entity_decode( wp_strip_all_tags( $clean ), ENT_QUOTES, 'UTF-8' ) ) as $ln ) {
		$ln = trim( preg_replace( '~\s+~u', ' ', $ln ) );
		if ( $ln !== '' && mb_strlen( $ln ) < 320 && preg_match( '~^([A-Za-z][A-Za-z ]{2,24}?)\s*[:\x{2013}\-]\s*(\S.{1,300})$~u', $ln, $m ) ) {
			$k = strtolower( trim( $m[1] ) );
			if ( ! isset( $kv[ $k ] ) ) { $kv[ $k ] = trim( $m[2] ); }
		}
	}
	$get = function ( $keys ) use ( $kv ) { foreach ( $keys as $k ) { if ( ! empty( $kv[ $k ] ) ) { return $kv[ $k ]; } } return ''; };
	$v = $get( array( 'original title', 'movie name', 'full name', 'series name' ) ); if ( $v !== '' ) { $o['original'] = mb_substr( $v, 0, 120 ); }
	$v = $get( array( 'director', 'directors', 'directed by' ) ); if ( $v !== '' ) { $o['director'] = mb_substr( $v, 0, 120 ); }
	$v = $get( array( 'stars', 'star cast', 'starring', 'cast', 'actors' ) ); if ( $v !== '' ) { $o['cast'] = mb_substr( $v, 0, 240 ); }
	$v = $get( array( 'language', 'languages', 'audio' ) ); if ( $v !== '' ) { $o['language'] = mb_substr( $v, 0, 80 ); }
	$v = $get( array( 'release date', 'released', 'release year', 'year', 'first air date' ) ); if ( $v !== '' && preg_match( '~\b((?:19|20)\d{2})\b~', $v, $m ) ) { $o['year'] = $m[1]; }
	$v = $get( array( 'imdb rating', 'imdb', 'rating' ) ); if ( $v !== '' && preg_match( '~(\d{1,2}(?:\.\d)?)~', $v, $m ) && (float) $m[1] > 0 && (float) $m[1] <= 10 ) { $o['rating'] = $m[1]; }
	$v = $get( array( 'runtime', 'duration', 'run time', 'movie runtime' ) );
	if ( $v !== '' ) {
		if ( preg_match( '~(\d+)\s*h\w*\s*(?:(\d+)\s*m)?~i', $v, $m ) ) { $o['runtime'] = (string) ( (int) $m[1] * 60 + ( isset( $m[2] ) ? (int) $m[2] : 0 ) ); }
		elseif ( preg_match( '~(\d{1,3})~', $v, $m ) ) { $o['runtime'] = $m[1]; }
	}
	$v = $get( array( 'genres', 'genre' ) );
	if ( $v !== '' ) {
		$g = array();
		foreach ( preg_split( '~\s*[,/|&]+\s*~', $v ) as $gg ) { $gg = trim( $gg, " .\t" ); if ( $gg !== '' && mb_strlen( $gg ) <= 24 && ! preg_match( '~\d~', $gg ) ) { $g[] = ucwords( strtolower( $gg ) ); } }
		if ( $g ) { $o['genres'] = array_slice( array_values( array_unique( $g ) ), 0, 6 ); }
	}

	// screenshots: the pictures right after a "Screenshots" heading
	$shots = array();
	$hd = $x->query( '//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6 or self::p or self::strong or self::b][contains(translate(normalize-space(.),"SCREENHOT","screenhot"),"screenshot")]' );
	if ( $hd->length ) {
		foreach ( $x->query( 'following::img', $hd->item( 0 ) ) as $im ) {
			$u = $abs( $src( $im ) );
			if ( ! $u || $u === $poster || preg_match( '~logo|icon|avatar|emoji|banner|sprite|button|gravatar~i', $u ) ) { continue; }
			$w = (int) $im->getAttribute( 'width' );
			if ( $w && $w < 120 ) { continue; }
			$shots[ $u ] = 1;
			if ( count( $shots ) >= 6 ) { break; }
		}
	}
	if ( $shots ) { $o['shots'] = array_keys( $shots ); }
	return $o;
}

/** Title not found on TMDB: save a draft with everything the source site's post page tells us (story, poster, details, screenshots). Links are fetched by the normal after-import hook. */
function imwbd_sr_draft( $ref, $type, $src = '', $url = '' ) {
	$type = $type === 'tvshows' ? 'tvshows' : 'movies';
	$year = '';
	if ( preg_match( '~\(((?:19|20)\d{2})\)\s*$~', $ref, $m ) ) { $year = $m[1]; $ref = trim( preg_replace( '~\s*\((?:19|20)\d{2}\)\s*$~', '', $ref ) ); }
	elseif ( preg_match( '~[\(\[]?\b((?:19|20)\d{2})\b~', (string) $src, $m ) ) { $year = $m[1]; }
	$ref = trim( $ref );
	if ( $ref === '' ) { return new WP_Error( 'imwbd_empty', 'Empty title' ); }
	$key = $type . '|' . strtolower( $ref );
	$ex  = get_posts( array( 'post_type' => $type, 'post_status' => 'any', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => '_imwbd_sr_ref', 'meta_value' => $key ) );
	if ( $ex ) { return new WP_Error( 'imwbd_exists', 'Already saved', (int) $ex[0] ); }
	$sc   = $url ? imwbd_sr_scrape( $url ) : array();
	$data = array( 'title' => $ref, 'year' => $year !== '' ? $year : ( isset( $sc['year'] ) ? $sc['year'] : '' ), 'type' => $type, 'overview' => '', 'poster' => '', 'genres' => array(), 'cats' => array(), 'shots' => array(), 'people' => array() );
	foreach ( array( 'rating', 'runtime', 'director', 'language', 'original', 'cast', 'tmdb_id', 'imdb_id', 'trailer', 'backdrop' ) as $k ) { $data[ $k ] = isset( $sc[ $k ] ) ? $sc[ $k ] : ''; }
	foreach ( array( 'overview', 'poster' ) as $k ) { if ( ! empty( $sc[ $k ] ) ) { $data[ $k ] = $sc[ $k ]; } }
	if ( ! empty( $sc['genres'] ) ) { $data['genres'] = $sc['genres']; }
	if ( ! empty( $sc['shots'] ) ) { $data['shots'] = $sc['shots']; }
	$r = imwbd_tmdb_save( $data, 0, 'draft' );
	if ( ! is_wp_error( $r ) ) {
		update_post_meta( $r, '_imwbd_sr_ref', $key );
		if ( $url ) { update_post_meta( $r, '_imwbd_src_url', esc_url_raw( $url ) ); }
	}
	return $r;
}
