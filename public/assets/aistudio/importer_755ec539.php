<?php
/**
 * IMWBD - Import movies and TV series from TMDB (by TMDB ID/link, IMDb ID/link or title search).
 * IMDb has no public API, so an IMDb ID is resolved through TMDB's "find" endpoint.
 * Optional OMDb key adds the real IMDb rating.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

function imwbd_tmdb_lang() {
	return imwbd_opt( 'tmdb_lang', 'en-US' );
}

/* ---------- API calls ---------- */
function imwbd_tmdb_request( $path, $args = array() ) {
	$key = trim( (string) imwbd_opt( 'tmdb_key' ) );
	if ( $key === '' ) {
		return new WP_Error( 'imwbd_nokey', __( 'Add your TMDB API key in IMWBD > Options first.', 'imwbd' ) );
	}
	$headers = array( 'Accept' => 'application/json' );
	if ( strpos( $key, 'eyJ' ) === 0 ) {
		$headers['Authorization'] = 'Bearer ' . $key; // v4 read access token
	} else {
		$args['api_key'] = $key; // v3 API key
	}
	$url   = add_query_arg( array_map( 'rawurlencode', $args ), 'https://api.themoviedb.org/3/' . ltrim( $path, '/' ) );
	$cache = 'imwbd_tmdb_' . md5( $url );
	$hit   = get_transient( $cache );
	if ( is_array( $hit ) ) { return $hit; }
	$res = wp_remote_get( $url, array( 'timeout' => 20, 'headers' => $headers ) );
	if ( is_wp_error( $res ) ) { return $res; }
	$code = (int) wp_remote_retrieve_response_code( $res );
	$body = json_decode( wp_remote_retrieve_body( $res ), true );
	if ( $code !== 200 || ! is_array( $body ) ) {
		$msg = ( is_array( $body ) && ! empty( $body['status_message'] ) ) ? $body['status_message'] : 'HTTP ' . $code;
		return new WP_Error( 'imwbd_tmdb', 'TMDB: ' . $msg );
	}
	set_transient( $cache, $body, HOUR_IN_SECONDS );
	return $body;
}

function imwbd_omdb_rating( $imdb_id ) {
	$key = trim( (string) imwbd_opt( 'omdb_key' ) );
	if ( $key === '' || ! $imdb_id ) { return ''; }
	$res = wp_remote_get( add_query_arg( array( 'i' => $imdb_id, 'apikey' => rawurlencode( $key ) ), 'https://www.omdbapi.com/' ), array( 'timeout' => 15 ) );
	if ( is_wp_error( $res ) ) { return ''; }
	$b = json_decode( wp_remote_retrieve_body( $res ), true );
	return ( is_array( $b ) && ! empty( $b['imdbRating'] ) && $b['imdbRating'] !== 'N/A' ) ? $b['imdbRating'] : '';
}

/* ---------- Search and resolve ---------- */
/** Clean a title coming from a source site: decode entities, curly quotes to plain, collapse spaces. */
function imwbd_tmdb_clean_q( $q ) {
	$q = html_entity_decode( (string) $q, ENT_QUOTES, 'UTF-8' );
	$q = str_replace( array( "\xE2\x80\x99", "\xE2\x80\x98", '`', "\xC2\xB4" ), "'", $q );
	$q = str_replace( array( "\xE2\x80\x93", "\xE2\x80\x94" ), '-', $q );
	return trim( preg_replace( '~\s+~u', ' ', $q ) );
}
/** 0-100 how alike two titles are. */
function imwbd_tmdb_sim( $a, $b ) {
	$n = function ( $s ) { return trim( preg_replace( '~[^a-z0-9]+~', ' ', strtolower( remove_accents( imwbd_tmdb_clean_q( $s ) ) ) ) ); };
	similar_text( $n( $a ), $n( $b ), $p );
	return $p;
}
/** Best result by title similarity (and release year when known); $min = minimum similarity accepted. */
function imwbd_tmdb_pick( $results, $q, $year, $min ) {
	$best = array(); $score = 0;
	foreach ( (array) $results as $r ) {
		if ( empty( $r['id'] ) ) { continue; }
		$t   = isset( $r['title'] ) ? $r['title'] : ( isset( $r['name'] ) ? $r['name'] : '' );
		$o   = isset( $r['original_title'] ) ? $r['original_title'] : ( isset( $r['original_name'] ) ? $r['original_name'] : '' );
		$sim = max( imwbd_tmdb_sim( $q, $t ), $o !== '' ? imwbd_tmdb_sim( $q, $o ) : 0 );
		$d   = isset( $r['release_date'] ) ? $r['release_date'] : ( isset( $r['first_air_date'] ) ? $r['first_air_date'] : '' );
		if ( $year && preg_match( '~^(\d{4})~', (string) $d, $m ) ) {
			if ( abs( (int) $m[1] - (int) $year ) > 2 ) { continue; } // same name, clearly another film
			if ( (int) $m[1] === (int) $year ) { $sim += 3; }
		}
		if ( $sim >= $min && $sim > $score ) { $score = $sim; $best = $r; }
	}
	return $best;
}

/** Search TMDB. Normal search first (title + year). If nothing: retry without the year, without "'s" / the subtitle, and with the first words only,
 *  and accept a result only when its title really looks like ours. $verify = also check the title on the normal search (used for the other type). */
function imwbd_tmdb_search( $q, $type, $verify = false ) {
	$q = imwbd_tmdb_clean_q( $q );
	$year = '';
	if ( preg_match( '~^(.+?)\s*\(((?:19|20)\d{2})\)$~', $q, $m ) ) { $q = trim( $m[1] ); $year = $m[2]; }
	$kind = $type === 'tvshows' ? 'tv' : 'movie';
	$run = function ( $query, $yr ) use ( $kind, $type ) {
		$args = array( 'query' => $query, 'language' => imwbd_tmdb_lang(), 'include_adult' => 'false' );
		if ( $yr ) { $args[ $type === 'tvshows' ? 'first_air_date_year' : 'year' ] = $yr; }
		$r = imwbd_tmdb_request( 'search/' . $kind, $args );
		if ( is_wp_error( $r ) ) { return $r; }
		return ( isset( $r['results'] ) && is_array( $r['results'] ) ) ? $r['results'] : array();
	};
	$r = $run( $q, $year );
	if ( is_wp_error( $r ) ) { return $r; }
	if ( $r ) {
		if ( ! $verify ) { return $r; }
		$p = imwbd_tmdb_pick( $r, $q, $year, 60 );
		return $p ? array( $p ) : array();
	}
	// relaxed tries
	$v = array();
	if ( $year ) { $v[] = $q; }
	$v[] = preg_replace( "~'s\\b~i", '', $q );
	$v[] = trim( preg_split( '~\s[:\-]\s|:\s~', $q )[0] );
	$w = preg_split( '~\s+~', preg_replace( "~'s\\b~i", '', $q ) );
	foreach ( array( 5, 4, 3, 2 ) as $n ) { if ( count( $w ) > $n ) { $v[] = implode( ' ', array_slice( $w, 0, $n ) ); } }
	$pool = array(); $seen = array(); $tried = array( strtolower( $year ? '' : $q ) => 1 );
	foreach ( $v as $qq ) {
		$qq = trim( $qq );
		if ( strlen( $qq ) < 4 || isset( $tried[ strtolower( $qq ) ] ) ) { continue; }
		$tried[ strtolower( $qq ) ] = 1;
		$rr = $run( $qq, '' );
		if ( is_wp_error( $rr ) ) { continue; }
		foreach ( $rr as $x ) { if ( ! empty( $x['id'] ) && ! isset( $seen[ $x['id'] ] ) ) { $seen[ $x['id'] ] = 1; $pool[] = $x; } }
	}
	$p = imwbd_tmdb_pick( $pool, $q, $year, 62 );
	return $p ? array( $p ) : array();
}

/** Returns array( tmdb_id, post_type ) or WP_Error. */
function imwbd_tmdb_resolve( $ref, $type ) {
	$ref = trim( (string) $ref );
	if ( preg_match( '~(tt\d{5,10})~i', $ref, $m ) ) {
		$imdb = strtolower( $m[1] );
		$f = imwbd_tmdb_request( 'find/' . $imdb, array( 'external_source' => 'imdb_id' ) );
		if ( is_wp_error( $f ) ) { return $f; }
		if ( ! empty( $f['movie_results'][0]['id'] ) ) { return array( (int) $f['movie_results'][0]['id'], 'movies' ); }
		if ( ! empty( $f['tv_results'][0]['id'] ) ) { return array( (int) $f['tv_results'][0]['id'], 'tvshows' ); }
		return new WP_Error( 'imwbd_nf', sprintf( __( 'Nothing found on TMDB for %s.', 'imwbd' ), $imdb ) );
	}
	if ( preg_match( '~themoviedb\.org/(movie|tv)/(\d+)~i', $ref, $m ) ) {
		return array( (int) $m[2], strtolower( $m[1] ) === 'tv' ? 'tvshows' : 'movies' );
	}
	if ( preg_match( '~^\d+$~', $ref ) ) {
		return array( (int) $ref, $type );
	}
	if ( $ref === '' ) { return new WP_Error( 'imwbd_empty', __( 'Enter an IMDb/TMDB ID, link or title.', 'imwbd' ) ); }
	$s = imwbd_tmdb_search( $ref, $type );
	if ( is_wp_error( $s ) ) { return $s; }
	if ( empty( $s[0]['id'] ) ) {
		// maybe TMDB lists it as the other kind (a series special instead of a movie, or the reverse)
		$o  = $type === 'tvshows' ? 'movies' : 'tvshows';
		$s2 = imwbd_tmdb_search( $ref, $o, true );
		if ( ! is_wp_error( $s2 ) && ! empty( $s2[0]['id'] ) ) { return array( (int) $s2[0]['id'], $o ); }
		return new WP_Error( 'imwbd_nf', sprintf( __( 'Nothing found on TMDB for "%s".', 'imwbd' ), $ref ) );
	}
	return array( (int) $s[0]['id'], $type );
}

/* ---------- Build data ---------- */
function imwbd_tmdb_data( $id, $type ) {
	$kind  = $type === 'tvshows' ? 'tv' : 'movie';
	$lang  = imwbd_tmdb_lang();
	$l2    = strtolower( substr( $lang, 0, 2 ) );
	$d = imwbd_tmdb_request( $kind . '/' . (int) $id, array(
		'language'               => $lang,
		'append_to_response'     => 'credits,videos,images,external_ids,keywords',
		'include_image_language' => $l2 . ',en,null',
		'include_video_language' => $l2 . ',en',
	) );
	if ( is_wp_error( $d ) ) { return $d; }
	$img = 'https://image.tmdb.org/t/p/';
	$tv  = ( $kind === 'tv' );

	$overview = isset( $d['overview'] ) ? $d['overview'] : '';
	if ( $overview === '' && $l2 !== 'en' ) { // fall back to English description
		$en = imwbd_tmdb_request( $kind . '/' . (int) $id, array( 'language' => 'en-US' ) );
		if ( ! is_wp_error( $en ) && ! empty( $en['overview'] ) ) { $overview = $en['overview']; }
	}

	$date = $tv ? ( isset( $d['first_air_date'] ) ? $d['first_air_date'] : '' ) : ( isset( $d['release_date'] ) ? $d['release_date'] : '' );

	$runtime = '';
	if ( ! $tv && ! empty( $d['runtime'] ) ) { $runtime = (string) (int) $d['runtime']; }
	if ( $tv && ! empty( $d['episode_run_time'][0] ) ) { $runtime = (string) (int) $d['episode_run_time'][0]; }

	$director = array();
	if ( $tv ) {
		foreach ( (array) ( isset( $d['created_by'] ) ? $d['created_by'] : array() ) as $p ) { if ( ! empty( $p['name'] ) ) { $director[] = $p['name']; } }
	} else {
		foreach ( (array) ( isset( $d['credits']['crew'] ) ? $d['credits']['crew'] : array() ) as $p ) {
			if ( isset( $p['job'] ) && $p['job'] === 'Director' && ! empty( $p['name'] ) ) { $director[] = $p['name']; }
		}
	}
	$cast = array();
	foreach ( array_slice( (array) ( isset( $d['credits']['cast'] ) ? $d['credits']['cast'] : array() ), 0, 8 ) as $p ) {
		if ( ! empty( $p['name'] ) ) { $cast[] = $p['name']; }
	}
	$people = array();
	if ( $tv ) {
		foreach ( (array) ( isset( $d['created_by'] ) ? $d['created_by'] : array() ) as $p ) {
			if ( ! empty( $p['name'] ) ) { $people[] = array( 'name' => $p['name'], 'role' => 'Creator', 'url' => ! empty( $p['profile_path'] ) ? 'https://image.tmdb.org/t/p/w185' . $p['profile_path'] : '', 'grp' => 'Director' ); }
		}
	} else {
		foreach ( (array) ( isset( $d['credits']['crew'] ) ? $d['credits']['crew'] : array() ) as $p ) {
			if ( isset( $p['job'] ) && $p['job'] === 'Director' && ! empty( $p['name'] ) ) { $people[] = array( 'name' => $p['name'], 'role' => 'Director', 'url' => ! empty( $p['profile_path'] ) ? 'https://image.tmdb.org/t/p/w185' . $p['profile_path'] : '', 'grp' => 'Director' ); }
		}
	}
	foreach ( array_slice( (array) ( isset( $d['credits']['cast'] ) ? $d['credits']['cast'] : array() ), 0, 15 ) as $p ) {
		if ( ! empty( $p['name'] ) ) { $people[] = array( 'name' => $p['name'], 'role' => isset( $p['character'] ) ? (string) $p['character'] : '', 'url' => ! empty( $p['profile_path'] ) ? 'https://image.tmdb.org/t/p/w185' . $p['profile_path'] : '', 'grp' => 'Cast' ); }
	}
	$langs = array();
	foreach ( (array) ( isset( $d['spoken_languages'] ) ? $d['spoken_languages'] : array() ) as $sl ) {
		if ( ! empty( $sl['english_name'] ) ) { $langs[] = $sl['english_name']; }
	}
	if ( ! $langs && ! empty( $d['original_language'] ) ) { $langs[] = strtoupper( $d['original_language'] ); }

	$trailer = '';
	$vids = isset( $d['videos']['results'] ) ? (array) $d['videos']['results'] : array();
	foreach ( array( 'Trailer', 'Teaser', '' ) as $want ) {
		foreach ( $vids as $v ) {
			if ( isset( $v['site'], $v['key'] ) && $v['site'] === 'YouTube' && ( $want === '' || ( isset( $v['type'] ) && $v['type'] === $want ) ) ) {
				$trailer = 'https://www.youtube.com/watch?v=' . $v['key'];
				break 2;
			}
		}
	}

	$shots = array();
	$n = (int) imwbd_opt( 'shots_count', 4 );
	foreach ( (array) ( isset( $d['images']['backdrops'] ) ? $d['images']['backdrops'] : array() ) as $b ) {
		if ( count( $shots ) >= $n ) { break; }
		if ( ! empty( $b['file_path'] ) && ( empty( $d['backdrop_path'] ) || $b['file_path'] !== $d['backdrop_path'] ) ) {
			$shots[] = $img . 'w780' . $b['file_path'];
		}
	}

	$genres = array();
	foreach ( (array) ( isset( $d['genres'] ) ? $d['genres'] : array() ) as $g ) { if ( ! empty( $g['name'] ) ) { $genres[] = $g['name']; } }
	$genres_raw = $genres;
	$genres     = imwbd_map_genres( $genres_raw, imwbd_tmdb_kw( $d ) );

	$imdb_id = ! empty( $d['imdb_id'] ) ? $d['imdb_id'] : ( ! empty( $d['external_ids']['imdb_id'] ) ? $d['external_ids']['imdb_id'] : '' );
	$rating  = imwbd_omdb_rating( $imdb_id );
	if ( $rating === '' && ! empty( $d['vote_average'] ) ) { $rating = number_format( (float) $d['vote_average'], 1 ); }

	return array(
		'type'     => $type,
		'tmdb_id'  => (string) (int) $id,
		'imdb_id'  => $imdb_id,
		'title'    => $tv ? ( isset( $d['name'] ) ? $d['name'] : '' ) : ( isset( $d['title'] ) ? $d['title'] : '' ),
		'original' => $tv ? ( isset( $d['original_name'] ) ? $d['original_name'] : '' ) : ( isset( $d['original_title'] ) ? $d['original_title'] : '' ),
		'overview' => $overview,
		'year'     => $date ? substr( $date, 0, 4 ) : '',
		'rating'   => $rating,
		'runtime'  => $runtime,
		'director' => implode( ', ', array_slice( $director, 0, 3 ) ),
		'cast'     => implode( ', ', $cast ),
		'language' => implode( ', ', $langs ),
		'trailer'  => $trailer,
		'poster'   => ! empty( $d['poster_path'] ) ? $img . 'w500' . $d['poster_path'] : '',
		'backdrop' => ! empty( $d['backdrop_path'] ) ? $img . 'w1280' . $d['backdrop_path'] : '',
		'shots'    => $shots,
		'genres'   => $genres,
		'cats'     => imwbd_auto_cats( $d, $tv, $genres_raw ),
		'olang'    => isset( $d['original_language'] ) ? (string) $d['original_language'] : '',
		'people'   => $people,
	);
}

/* ---------- Auto categories (taxonomy "collections") and genres ---------- */
function imwbd_tmdb_kw( $d ) {
	$kw = array();
	foreach ( array( 'keywords', 'results' ) as $k ) { foreach ( (array) ( isset( $d['keywords'][ $k ] ) ? $d['keywords'][ $k ] : array() ) as $x ) { if ( ! empty( $x['name'] ) ) { $kw[] = strtolower( $x['name'] ); } } }
	return $kw;
}

/** TMDB genre names -> the genres of the header menu. Animation also goes to Anime. */
function imwbd_map_genres( $names, $kw ) {
	$map = array(
		'Science Fiction'  => array( 'Sci-Fi' ),
		'Sci-Fi & Fantasy' => array( 'Sci-Fi', 'Fantasy' ),
		'Action & Adventure' => array( 'Action', 'Adventure' ),
		'War & Politics'   => array( 'War' ),
		'Animation'        => array( 'Animation & Cartoon Movies', 'Anime' ),
	);
	$out = array();
	foreach ( (array) $names as $n ) { foreach ( isset( $map[ $n ] ) ? $map[ $n ] : array( $n ) as $m ) { $out[] = $m; } }
	foreach ( $kw as $w ) {
		if ( strpos( $w, 'psychological' ) !== false ) { $out[] = 'Psychological'; }
		if ( preg_match( '/\bsports?\b/', $w ) ) { $out[] = 'Sports'; }
		if ( preg_match( '/biography|biopic/', $w ) ) { $out[] = 'Biography'; }
	}
	return array_values( array_unique( $out ) );
}

function imwbd_auto_cats( $d, $tv, $genres ) {
	$cats = array();
	$kw   = imwbd_tmdb_kw( $d );
	$cos = array();
	foreach ( (array) ( isset( $d['production_companies'] ) ? $d['production_companies'] : array() ) as $c ) { if ( ! empty( $c['name'] ) ) { $cos[] = strtolower( $c['name'] ); } }
	$col = isset( $d['belongs_to_collection']['name'] ) ? strtolower( (string) $d['belongs_to_collection']['name'] ) : '';
	$hero = false;
	foreach ( $kw as $w ) { if ( preg_match( '/superhero|super hero|supervillain|marvel cinematic universe|\bmcu\b|dc extended universe|dceu|dc comics|dc universe|marvel comics|x-men|based on marvel|based on dc/', $w ) ) { $hero = true; break; } }
	foreach ( $cos as $c ) { if ( preg_match( '/^(marvel studios|marvel entertainment|marvel television|marvel animation|dc films|dc studios|dc entertainment|dc comics|dc animation)\b/', $c ) ) { $hero = true; break; } }
	if ( ! $hero && $col !== '' && preg_match( '/\b(avengers|spider-man|batman|superman|x-men|iron man|captain america|thor|guardians of the galaxy|deadpool|wolverine|justice league|aquaman|wonder woman|black panther|flash|shazam|fantastic four|venom|blade|suicide squad)\b/', $col ) ) { $hero = true; }
	if ( $hero ) { $cats[] = 'DC, Marvel or Superhero Movies & TV Series'; }

	$ol  = strtolower( isset( $d['original_language'] ) ? (string) $d['original_language'] : '' );
	$map = array( 'hi' => 'Bollywood Hindi', 'bn' => 'Bangla', 'en' => 'English (Hollywood)', 'ta' => 'Tamil', 'te' => 'Telugu', 'ml' => 'Malayalam', 'kn' => 'Kannada', 'ko' => 'Korean', 'ja' => 'Japanese & Chinese', 'zh' => 'Japanese & Chinese', 'cn' => 'Japanese & Chinese', 'tr' => 'Turkish', 'es' => 'Spanish', 'ur' => 'Pakistani Movies' );
	if ( isset( $map[ $ol ] ) ) { $cats[] = $map[ $ol ]; }
	foreach ( (array) ( isset( $d['production_countries'] ) ? $d['production_countries'] : array() ) as $pc ) { if ( isset( $pc['iso_3166_1'] ) && $pc['iso_3166_1'] === 'PK' ) { $cats[] = 'Pakistani Movies'; } }
	if ( $tv ) {
		$cats[] = 'Tv & Web Series';
		if ( array_intersect( (array) $genres, array( 'Reality', 'Talk', 'News', 'Soap' ) ) ) { $cats[] = 'TV Show'; }
	}
	if ( ! $cats ) { $cats[] = 'Others'; }
	return array_values( array_unique( $cats ) );
}

/** Dual Audio / Hindi Dubbed categories come from the language of the links, so they are set whenever links are saved. */
function imwbd_links_cats( $post_id ) {
	if ( imwbd_opt( 'auto_cats', '1' ) !== '1' ) { return; }
	$lang = imwbd_links_lang_label( get_post_meta( $post_id, '_imwbd_links', true ) );
	if ( $lang === '' ) { return; }
	$add = array();
	if ( stripos( $lang, 'dual audio' ) === 0 ) { $add[] = 'Dual Audio'; }
	elseif ( $lang === 'Hindi' ) {
		$ol = strtolower( (string) get_post_meta( $post_id, '_imwbd_olang', true ) );
		if ( $ol !== '' && $ol !== 'hi' ) { $add[] = 'Hindi Dubbed'; }
	}
	if ( $add ) {
		wp_set_object_terms( $post_id, $add, 'collections', true );
		wp_remove_object_terms( $post_id, 'Others', 'collections' );
	}
}

/* ---------- Title suffix (set in IMWBD > Options, can be left empty) ---------- */
function imwbd_title_suffix( $type ) {
	$o   = get_option( 'imwbd_options', array() );
	$key = $type === 'tvshows' ? 'suffix_tv' : 'suffix_movie';
	return trim( isset( $o[ $key ] ) ? (string) $o[ $key ] : ( $type === 'tvshows' ? 'Dual Audio [Hindi ORG & ENG] WEB-DL 480p & 720p' : 'Dual Audio [Hindi ORG & ENG] WEB-DL 480p, 720p & 1080p | GDRive' ) );
}

/* ---------- Title language follows the Language column of the links table ---------- */
/** Dual Audio [..] / Hindi / Bangla / English ... from the links' Language values (most common wins). '' when no links carry a language. */
function imwbd_links_lang_label( $links ) {
	$count = array(); $label = array();
	foreach ( (array) $links as $l ) {
		if ( ! is_array( $l ) || empty( $l['lang'] ) ) { continue; }
		$v = trim( preg_replace( '/\s+/', ' ', (string) $l['lang'] ) );
		if ( $v === '' ) { continue; }
		$langs = preg_match_all( '/\b(hindi|hin|english|eng|bangla|bengali|ben|tamil|tam|telugu|tel|malayalam|kannada|urdu|korean|japanese|spanish|french|chinese)\b/i', $v );
		if ( preg_match( '/dual|multi/i', $v ) || $langs >= 2 ) {
			if ( preg_match( '/[\[(]([^\])]{1,40})[\])]/', $v, $m ) ) { $k = 'Dual Audio [' . trim( $m[1] ) . ']'; }
			elseif ( $langs >= 2 ) { $k = 'Dual Audio [' . trim( preg_replace( '/^(dual audio|dual)\s*/i', '', $v ) ) . ']'; }
			else { $k = 'Dual Audio [Hindi ORG & ENG]'; }
		} elseif ( preg_match( '/bangla|bengali|\bben\b/i', $v ) ) { $k = 'Bangla'; }
		elseif ( preg_match( '/hindi|\bhin\b/i', $v ) ) { $k = 'Hindi'; }
		elseif ( preg_match( '/english|\beng\b/i', $v ) ) { $k = 'English'; }
		elseif ( $langs === 1 && preg_match( '/^[A-Za-z]{3,12}$/', $v ) ) { $k = ucfirst( strtolower( $v ) ); }
		else { continue; }
		$key = strtolower( $k );
		$count[ $key ] = isset( $count[ $key ] ) ? $count[ $key ] + 1 : 1;
		$label[ $key ] = $k;
	}
	if ( ! $count ) { return ''; }
	arsort( $count );
	return $label[ key( $count ) ];
}

/** Card badge (e.g. "Dual Audio ORG"): when it is a language badge, show the language of the links table instead (Hindi / Bangla / English / Dual Audio ORG). An empty badge is filled from the links language too. Other badges (WEB-DL, HD Rip ...) stay as typed. */
function imwbd_badge_label( $q, $post_id = 0 ) {
	$q = trim( (string) $q );
	if ( $q !== '' && ! preg_match( '/^(dual audio(\s*org)?|hindi(\s*(org|dubbed))?|bangla|bengali|english)$/i', $q ) ) { return $q; }
	$lang = imwbd_links_lang_label( get_post_meta( $post_id ? $post_id : get_the_ID(), '_imwbd_links', true ) );
	if ( $lang === '' ) { // links carry no language: follow the language written in the title ending
		$t = get_the_title( $post_id ? $post_id : get_the_ID() );
		if ( preg_match( '/\b(dual audio|hindi dubbed|hindi|bangla|bengali|english)\b/i', $t, $m ) ) {
			$w = strtolower( $m[1] );
			$lang = $w === 'dual audio' ? 'Dual Audio' : ( $w === 'bengali' ? 'Bangla' : ucwords( $w ) );
		}
	}
	if ( $lang === '' ) { return $q; }
	return stripos( $lang, 'dual audio' ) === 0 ? 'Dual Audio ORG' : $lang;
}

/** Rewrite only the language words at the start of the title ending, e.g. "Dual Audio [Hindi ORG & ENG] WEB-DL ..." -> "Bangla WEB-DL ...". */
function imwbd_suffix_with_lang( $suffix, $lang ) {
	if ( $lang === '' || $suffix === '' ) { return $suffix; }
	$re = '/^(?:dual audio(?:\s*[\[(][^\])]*[\])])?|hindi dubbed|hindi|bangla|bengali|english|tamil|telugu)(?=\s|$)/i';
	return preg_match( $re, $suffix ) ? preg_replace( $re, $lang, $suffix, 1 ) : $suffix;
}

/** Re-set the title ending of an imported post from its links table. Untouched if the title was edited by hand or no link has a language. */
function imwbd_retitle_from_links( $post_id ) {
	$post = get_post( $post_id );
	if ( ! $post || ! in_array( $post->post_type, array( 'movies', 'tvshows' ), true ) ) { return false; }
	imwbd_links_cats( $post_id );
	$base = (string) get_post_meta( $post_id, '_imwbd_title_base', true );
	$lre  = '(?:dual audio(?:\s*[\[(][^\])]*[\])])?|hindi dubbed|hindi|bangla|bengali|english|tamil|telugu)';
	if ( $base === '' || strpos( $post->post_title, $base ) !== 0 ) {
		// Older posts (or a base that no longer matches): work it out from the current title ending.
		$rest = trim( preg_replace( '/^' . $lre . '(?=\s|$)/i', '', imwbd_title_suffix( $post->post_type ), 1 ) );
		$t    = $post->post_title;
		if ( $rest !== '' && substr( $t, -strlen( $rest ) ) === $rest ) { $t = rtrim( substr( $t, 0, -strlen( $rest ) ) ); }
		elseif ( $rest !== '' ) { return false; }
		$b = trim( preg_replace( '/\s*' . $lre . '\s*$/i', '', $t ) );
		if ( $b === '' || $b === $post->post_title ) { return false; }
		$base = $b;
		update_post_meta( $post_id, '_imwbd_title_base', $base );
	}
	$lang = imwbd_links_lang_label( get_post_meta( $post_id, '_imwbd_links', true ) );
	if ( $lang === '' ) { return false; }
	$suffix = imwbd_suffix_with_lang( imwbd_title_suffix( $post->post_type ), $lang );
	$title  = sanitize_text_field( trim( $base . ' ' . $suffix ) );
	if ( $title === $post->post_title ) { return false; }
	global $wpdb;
	$wpdb->update( $wpdb->posts, array( 'post_title' => $title ), array( 'ID' => (int) $post_id ) );
	clean_post_cache( $post_id );
	return true;
}

/* ---------- Save into a post ---------- */
function imwbd_find_imported( $tmdb_id, $type ) {
	$ids = get_posts( array( 'post_type' => $type, 'post_status' => 'any', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => '_imwbd_tmdb_id', 'meta_value' => (string) $tmdb_id ) );
	return $ids ? (int) $ids[0] : 0;
}

function imwbd_tmdb_save( $data, $post_id = 0, $status = 'draft' ) {
	$title = $data['title'];
	if ( imwbd_opt( 'import_year', '1' ) === '1' && $data['year'] ) { $title .= ' (' . $data['year'] . ')'; }
	$suffix = imwbd_title_suffix( $post_id ? get_post_type( $post_id ) : $data['type'] );
	if ( $suffix !== '' ) { $title .= ' ' . $suffix; }
	$arr = array( 'post_title' => sanitize_text_field( $title ) );
	if ( $data['overview'] !== '' ) { $arr['post_content'] = sanitize_textarea_field( $data['overview'] ); }

	if ( $post_id ) {
		$arr['ID'] = $post_id;
		if ( get_post_status( $post_id ) === 'auto-draft' ) { $arr['post_status'] = 'draft'; }
		$r = wp_update_post( $arr, true );
	} else {
		$arr['post_type']   = $data['type'];
		$arr['post_status'] = $status === 'publish' ? 'publish' : 'draft';
		$r = wp_insert_post( $arr, true );
	}
	if ( is_wp_error( $r ) ) { return $r; }
	$post_id = (int) $r;
	update_post_meta( $post_id, '_imwbd_title_base', sanitize_text_field( $data['title'] . ( imwbd_opt( 'import_year', '1' ) === '1' && $data['year'] ? ' (' . $data['year'] . ')' : '' ) ) );

	foreach ( array( 'rating', 'year', 'runtime', 'director', 'language', 'original', 'cast', 'tmdb_id', 'imdb_id' ) as $k ) {
		if ( $data[ $k ] !== '' ) { update_post_meta( $post_id, '_imwbd_' . $k, sanitize_text_field( $data[ $k ] ) ); }
	}
	foreach ( array( 'trailer', 'backdrop' ) as $k ) {
		if ( $data[ $k ] !== '' ) { update_post_meta( $post_id, '_imwbd_' . $k, esc_url_raw( $data[ $k ] ) ); }
	}
	if ( $data['shots'] ) { update_post_meta( $post_id, '_imwbd_shots', implode( "\n", array_map( 'esc_url_raw', $data['shots'] ) ) ); }
	if ( ! empty( $data['people'] ) ) {
		$clean = array();
		foreach ( $data['people'] as $pp ) { $clean[] = array( 'name' => sanitize_text_field( $pp['name'] ), 'role' => sanitize_text_field( $pp['role'] ), 'url' => esc_url_raw( $pp['url'] ), 'grp' => sanitize_text_field( $pp['grp'] ) ); }
		update_post_meta( $post_id, '_imwbd_people', $clean );
	}
	if ( ! empty( $GLOBALS['imwbd_force_anime'] ) ) { $data['genres'] = array_values( array_unique( array_merge( (array) $data['genres'], array( 'Anime' ) ) ) ); }
	if ( $data['genres'] ) { wp_set_object_terms( $post_id, $data['genres'], 'genres' ); }
	if ( ! empty( $data['olang'] ) ) { update_post_meta( $post_id, '_imwbd_olang', sanitize_text_field( $data['olang'] ) ); }
	if ( ! empty( $data['cats'] ) && imwbd_opt( 'auto_cats', '1' ) === '1' ) { wp_set_object_terms( $post_id, $data['cats'], 'collections', true ); } // added to the ones already set

	// Poster -> media library -> featured image (skipped if this same poster is already set).
	if ( $data['poster'] && ! ( has_post_thumbnail( $post_id ) && get_post_meta( $post_id, '_imwbd_poster_src', true ) === $data['poster'] ) ) {
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$att = media_sideload_image( $data['poster'], $post_id, $data['title'], 'id' );
		if ( ! is_wp_error( $att ) ) {
			set_post_thumbnail( $post_id, $att );
			update_post_meta( $post_id, '_imwbd_poster_src', $data['poster'] );
		}
	}
	do_action( 'imwbd_after_import', $post_id );
	return $post_id;
}

/** Full import: ref (IMDb/TMDB ID or link, or title) -> post ID. */
function imwbd_tmdb_import( $ref, $type, $post_id = 0, $status = 'draft' ) {
	$res = imwbd_tmdb_resolve( $ref, $type );
	if ( is_wp_error( $res ) ) { return $res; }
	list( $tmdb_id, $found_type ) = $res;
	if ( ! $post_id ) {
		$exists = imwbd_find_imported( $tmdb_id, $found_type );
		if ( $exists ) { return new WP_Error( 'imwbd_exists', __( 'Already imported', 'imwbd' ), $exists ); }
	}
	$data = imwbd_tmdb_data( $tmdb_id, $found_type );
	if ( is_wp_error( $data ) ) { return $data; }
	if ( $post_id ) { $data['type'] = get_post_type( $post_id ); }
	return imwbd_tmdb_save( $data, $post_id, $status );
}

/* ---------- Meta box on the edit screen ---------- */
add_action( 'add_meta_boxes', function () {
	foreach ( array( 'movies', 'tvshows' ) as $pt ) {
		add_meta_box( 'imwbd_fetch', __( 'Fetch from TMDB / IMDb', 'imwbd' ), 'imwbd_box_fetch', $pt, 'side', 'high' );
	}
} );
function imwbd_box_fetch( $post ) {
	?>
	<p><input type="text" id="imwbd-fetch-ref" style="width:100%" placeholder="tt1375666 / TMDB ID / link / title"></p>
	<p><button type="button" class="button button-primary" id="imwbd-fetch-btn"><?php esc_html_e( 'Fetch and fill', 'imwbd' ); ?></button> <span id="imwbd-fetch-st"></span></p>
	<p class="description"><?php esc_html_e( 'Fills title, description, poster, details, genres, trailer and screenshots, then reloads this page. Servers and links are not touched.', 'imwbd' ); ?></p>
	<script>
	(function(){
		var b=document.getElementById('imwbd-fetch-btn'),i=document.getElementById('imwbd-fetch-ref'),s=document.getElementById('imwbd-fetch-st');
		i.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();b.click();}});
		b.addEventListener('click',function(){
			var r=i.value.trim();if(!r){i.focus();return;}
			if(!confirm(<?php echo wp_json_encode( __( 'Fetch data now? Unsaved changes on this page will be lost.', 'imwbd' ) ); ?>)){return;}
			b.disabled=true;s.textContent=<?php echo wp_json_encode( __( 'Fetching...', 'imwbd' ) ); ?>;
			var f=new FormData();f.append('action','imwbd_fetch');f.append('nonce',<?php echo wp_json_encode( wp_create_nonce( 'imwbd_fetch' ) ); ?>);f.append('post_id','<?php echo (int) $post->ID; ?>');f.append('ref',r);
			fetch(<?php echo wp_json_encode( admin_url( 'admin-ajax.php' ) ); ?>,{method:'POST',body:f,credentials:'same-origin'}).then(function(x){return x.json();}).then(function(j){
				if(j&&j.success){s.textContent=<?php echo wp_json_encode( __( 'Done, reloading...', 'imwbd' ) ); ?>;window.onbeforeunload=null;location.href=j.data.url;}
				else{b.disabled=false;s.textContent=(j&&j.data&&j.data.msg)?j.data.msg:'Error';}
			}).catch(function(){b.disabled=false;s.textContent='Network error';});
		});
	})();
	</script>
	<?php
}
add_action( 'wp_ajax_imwbd_fetch', function () {
	check_ajax_referer( 'imwbd_fetch', 'nonce' );
	$post_id = isset( $_POST['post_id'] ) ? absint( $_POST['post_id'] ) : 0;
	if ( ! $post_id || ! current_user_can( 'edit_post', $post_id ) ) { wp_send_json_error( array( 'msg' => 'Not allowed' ) ); }
	$ref = isset( $_POST['ref'] ) ? sanitize_text_field( wp_unslash( $_POST['ref'] ) ) : '';
	$r = imwbd_tmdb_import( $ref, get_post_type( $post_id ), $post_id );
	if ( is_wp_error( $r ) ) { wp_send_json_error( array( 'msg' => $r->get_error_message() ) ); }
	wp_send_json_success( array( 'url' => get_edit_post_link( $post_id, 'raw' ) ) );
} );

/* ---------- Import page (search + bulk) ---------- */
add_action( 'admin_menu', function () {
	add_submenu_page( 'imwbd-options', __( 'IMWBD Options', 'imwbd' ), __( 'Options', 'imwbd' ), 'manage_options', 'imwbd-options', 'imwbd_options_page' );
	add_submenu_page( 'imwbd-options', __( 'Import from TMDB / IMDb', 'imwbd' ), __( 'Import Movies', 'imwbd' ), 'edit_posts', 'imwbd-import', 'imwbd_import_page' );
}, 20 );

function imwbd_import_page() {
	if ( ! current_user_can( 'edit_posts' ) ) { return; }
	$q = isset( $_GET['q'] ) ? sanitize_text_field( wp_unslash( $_GET['q'] ) ) : '';
	$t = ( isset( $_GET['t'] ) && $_GET['t'] === 'tvshows' ) ? 'tvshows' : 'movies';
	echo '<div class="wrap"><h1>' . esc_html__( 'Import from TMDB / IMDb', 'imwbd' ) . '</h1>';

	if ( trim( (string) imwbd_opt( 'tmdb_key' ) ) === '' ) {
		echo '<div class="notice notice-warning"><p>' . sprintf( esc_html__( 'First add a free TMDB API key in %s.', 'imwbd' ), '<a href="' . esc_url( admin_url( 'admin.php?page=imwbd-options' ) ) . '">IMWBD &gt; Options</a>' ) . '</p></div>';
	}

	$done = get_transient( 'imwbd_import_res_' . get_current_user_id() );
	if ( $done ) {
		delete_transient( 'imwbd_import_res_' . get_current_user_id() );
		echo '<div class="notice notice-info"><ul style="margin:.6em 0">';
		foreach ( $done as $line ) { echo '<li>' . wp_kses( $line, array( 'a' => array( 'href' => array() ), 'b' => array() ) ) . '</li>'; }
		echo '</ul></div>';
	}

	$sel = function ( $name, $val ) {
		$o = '<select name="' . esc_attr( $name ) . '">';
		foreach ( array( 'movies' => __( 'Movie', 'imwbd' ), 'tvshows' => __( 'TV Series', 'imwbd' ) ) as $k => $l ) { $o .= '<option value="' . $k . '"' . selected( $val, $k, false ) . '>' . esc_html( $l ) . '</option>'; }
		return $o . '</select>';
	};
	$status_sel = '<select name="status"><option value="draft">' . esc_html__( 'Save as draft', 'imwbd' ) . '</option><option value="publish">' . esc_html__( 'Publish now', 'imwbd' ) . '</option></select> <label><input type="checkbox" name="anime" value="1"> ' . esc_html__( 'Anime', 'imwbd' ) . '</label>';

	// Search
	echo '<h2>' . esc_html__( 'Search by title', 'imwbd' ) . '</h2>';
	echo '<form method="get"><input type="hidden" name="page" value="imwbd-import">';
	echo '<input type="search" name="q" class="regular-text" value="' . esc_attr( $q ) . '" placeholder="Inception (2010)"> ' . $sel( 't', $t ) . ' ';
	submit_button( __( 'Search', 'imwbd' ), 'secondary', '', false );
	echo '</form>';

	if ( $q !== '' ) {
		$res = imwbd_tmdb_search( $q, $t );
		if ( is_wp_error( $res ) ) {
			echo '<div class="notice notice-error"><p>' . esc_html( $res->get_error_message() ) . '</p></div>';
		} elseif ( ! $res ) {
			echo '<p>' . esc_html__( 'No results.', 'imwbd' ) . '</p>';
		} else {
			echo '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin:14px 0">';
			foreach ( array_slice( $res, 0, 20 ) as $r ) {
				$name = $t === 'tvshows' ? ( isset( $r['name'] ) ? $r['name'] : '' ) : ( isset( $r['title'] ) ? $r['title'] : '' );
				$date = $t === 'tvshows' ? ( isset( $r['first_air_date'] ) ? $r['first_air_date'] : '' ) : ( isset( $r['release_date'] ) ? $r['release_date'] : '' );
				$have = imwbd_find_imported( (int) $r['id'], $t );
				echo '<div style="background:#fff;border:1px solid #dcdcde;border-radius:6px;padding:8px">';
				echo ! empty( $r['poster_path'] ) ? '<img src="' . esc_url( 'https://image.tmdb.org/t/p/w185' . $r['poster_path'] ) . '" style="width:100%;border-radius:4px" loading="lazy" alt="">' : '<div style="aspect-ratio:2/3;background:#eee;border-radius:4px"></div>';
				echo '<p style="margin:6px 0"><b>' . esc_html( $name ) . '</b> ' . esc_html( $date ? '(' . substr( $date, 0, 4 ) . ')' : '' ) . '</p>';
				if ( $have ) {
					echo '<a class="button" href="' . esc_url( get_edit_post_link( $have ) ) . '">' . esc_html__( 'Imported - edit', 'imwbd' ) . '</a>';
				} else {
					echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
					wp_nonce_field( 'imwbd_import' );
					echo '<input type="hidden" name="action" value="imwbd_import"><input type="hidden" name="refs" value="' . (int) $r['id'] . '"><input type="hidden" name="type" value="' . esc_attr( $t ) . '">';
					echo $status_sel . ' ';
					submit_button( __( 'Import', 'imwbd' ), 'primary small', '', false );
					echo '</form>';
				}
				echo '</div>';
			}
			echo '</div>';
		}
	}

	// Bulk
	echo '<hr><h2>' . esc_html__( 'Import by IMDb / TMDB ID or link', 'imwbd' ) . '</h2>';
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
	wp_nonce_field( 'imwbd_import' );
	echo '<input type="hidden" name="action" value="imwbd_import">';
	echo '<textarea name="refs" rows="7" class="large-text code" placeholder="tt1375666&#10;https://www.imdb.com/title/tt0903747/&#10;https://www.themoviedb.org/movie/27205&#10;27205"></textarea>';
	echo '<p>' . esc_html__( 'One per line, up to 20 at a time. IMDb IDs and TMDB links detect movie/series automatically; plain TMDB numbers use this type:', 'imwbd' ) . ' ' . $sel( 'type', $t ) . ' ' . $status_sel . '</p>';
	submit_button( __( 'Import all', 'imwbd' ) );
	echo '</form></div>';
}

add_action( 'admin_post_imwbd_import', function () {
	if ( ! current_user_can( 'edit_posts' ) ) { wp_die( 'Not allowed' ); }
	check_admin_referer( 'imwbd_import' );
	$type   = ( isset( $_POST['type'] ) && $_POST['type'] === 'tvshows' ) ? 'tvshows' : 'movies';
	$status = ( isset( $_POST['status'] ) && $_POST['status'] === 'publish' && current_user_can( 'publish_posts' ) ) ? 'publish' : 'draft';
	$refs   = isset( $_POST['refs'] ) ? preg_split( '/\r\n|\r|\n/', wp_unslash( $_POST['refs'] ) ) : array();
	$refs   = array_slice( array_values( array_filter( array_map( 'trim', array_map( 'sanitize_text_field', $refs ) ) ) ), 0, 20 );
	if ( ! empty( $_POST['anime'] ) ) { $GLOBALS['imwbd_force_anime'] = 1; }
	if ( function_exists( 'set_time_limit' ) ) { @set_time_limit( 300 ); }
	$out = array();
	foreach ( $refs as $ref ) {
		$r = imwbd_tmdb_import( $ref, $type, 0, $status );
		if ( is_wp_error( $r ) ) {
			$ex = $r->get_error_data();
			$out[] = '<b>' . esc_html( $ref ) . '</b>: ' . esc_html( $r->get_error_message() ) . ( $ex ? ' - <a href="' . esc_url( get_edit_post_link( (int) $ex, 'raw' ) ) . '">' . esc_html( get_the_title( (int) $ex ) ) . '</a>' : '' );
		} else {
			$out[] = esc_html__( 'Imported:', 'imwbd' ) . ' <a href="' . esc_url( get_edit_post_link( $r, 'raw' ) ) . '">' . esc_html( get_the_title( $r ) ) . '</a>';
		}
	}
	if ( ! $out ) { $out[] = esc_html__( 'Nothing to import.', 'imwbd' ); }
	set_transient( 'imwbd_import_res_' . get_current_user_id(), $out, 10 * MINUTE_IN_SECONDS );
	wp_safe_redirect( admin_url( 'admin.php?page=imwbd-import' ) );
	exit;
} );
