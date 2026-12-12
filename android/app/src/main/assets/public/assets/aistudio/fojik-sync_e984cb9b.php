<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Auto link sync: searches the source site (IMWBD > Options > Link source URL),
 * reads the download links from the matching page and saves them into the post's Links box.
 */

function imwbd_fj_base() {
	$u = trim( (string) imwbd_opt( 'fj_source', 'https://fojik.com/' ) );
	if ( $u === '' ) { return ''; }
	if ( ! preg_match( '#^https?://#i', $u ) ) { $u = 'https://' . $u; }
	return trailingslashit( esc_url_raw( $u ) );
}

/** Main source first, then the backup sources. Each: array( base URL, own search URL pattern or '', anime-first flag: third part of the line is the word anime ). */
function imwbd_fj_sources() {
	$out = array(); $seen = array();
	$m = imwbd_fj_base();
	if ( $m !== '' ) { $out[] = array( $m, trim( (string) imwbd_opt( 'fj_search', '' ) ) ); $seen[ $m ] = 1; }
	foreach ( preg_split( '/[\r\n,]+/', trim( (string) imwbd_opt( 'fj_source_more', '' ) ) ) as $e ) {
		$pp = explode( '|', $e, 3 );
		$u  = trim( $pp[0] );
		if ( $u === '' ) { continue; }
		if ( ! preg_match( '#^https?://#i', $u ) ) { $u = 'https://' . $u; }
		$u = trailingslashit( esc_url_raw( $u ) );
		if ( isset( $seen[ $u ] ) ) { continue; }
		$seen[ $u ] = 1;
		$out[] = array( $u, isset( $pp[1] ) ? trim( $pp[1] ) : '', isset( $pp[2] ) && stripos( $pp[2], 'anime' ) !== false );
	}
	return $out;
}
/** Anime = in the Anime category, or has the Animation genre (any language). */
function imwbd_is_anime( $post_id ) {
	return has_term( 'Anime', 'genres', $post_id ) || has_term( 'Animation & Cartoon Movies', 'genres', $post_id ) || has_term( 'Animation', 'genres', $post_id ) || has_term( 'Anime', 'collections', $post_id );
}

/** Sources in the order they are searched for this post (anime: sources marked "anime" first). */
function imwbd_fj_ordered_sources( $post_id ) {
	$srcs = imwbd_fj_sources();
	if ( imwbd_is_anime( $post_id ) ) {
		$a = array(); $o = array();
		foreach ( $srcs as $x ) { if ( ! empty( $x[2] ) ) { $a[] = $x; } else { $o[] = $x; } }
		$srcs = array_merge( $a, $o );
	}
	return $srcs;
}

function imwbd_fj_bases() { return array_map( function ( $x ) { return $x[0]; }, imwbd_fj_sources() ); }

function imwbd_fj_get( $url ) {
	$r = wp_remote_get( $url, array(
		'timeout'    => 25,
		'redirection'=> 5,
		'user-agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
		'headers'    => array( 'Accept' => 'text/html,application/xhtml+xml', 'Accept-Language' => 'en-US,en;q=0.9' ),
	) );
	if ( is_wp_error( $r ) ) { return $r; }
	$code = (int) wp_remote_retrieve_response_code( $r );
	if ( $code < 200 || $code >= 300 ) { return new WP_Error( 'imwbd_fj_http', 'Source site returned HTTP ' . $code ); }
	return (string) wp_remote_retrieve_body( $r );
}

function imwbd_fj_dom( $html ) {
	if ( ! class_exists( 'DOMDocument' ) ) { return null; }
	$d = new DOMDocument();
	libxml_use_internal_errors( true );
	$d->loadHTML( '<?xml encoding="utf-8" ?>' . $html );
	libxml_clear_errors();
	return $d;
}

function imwbd_fj_norm( $s, $keep_years = false ) {
	$s = strtolower( wp_strip_all_tags( (string) $s ) );
	// Years are dropped, unless the title itself is a number like "1917" or "2012" (then they must stay).
	if ( ! $keep_years ) { $s = preg_replace( '/\(?\b(19|20)\d{2}\b\)?/', ' ', $s ); }
	$s = preg_replace( '/\b(dual audio|hindi|org|eng|english|bangla|web-?dl|webrip|bluray|hdrip|hdtc|hq|480p|720p|1080p|2160p|gdrive|download|full movie|movie|series|season|complete|x264|x265|hevc)\b/', ' ', $s );
	$s = preg_replace( '/[^a-z0-9\x{0980}-\x{09FF}]+/u', ' ', $s );
	return trim( preg_replace( '/\s+/', ' ', $s ) );
}

/** Find the best matching post URL on the source site for a title / year. */
function imwbd_fj_find( $title, $year = '', $base = '', $custom = '' ) {
	if ( $base === '' ) { $base = imwbd_fj_base(); $custom = trim( (string) imwbd_opt( 'fj_search', '' ) ); }
	if ( $base === '' ) { return new WP_Error( 'imwbd_fj_off', 'Link source URL is empty' ); }
	$want = imwbd_fj_norm( $title );
	$keepy = false;
	if ( $want === '' ) { $keepy = true; $want = imwbd_fj_norm( $title, true ); }
	if ( $want === '' ) { return new WP_Error( 'imwbd_fj_title', 'No title' ); }
	$q = rawurlencode( $want );
	$tries = array();
	if ( $custom !== '' && strpos( $custom, '{q}' ) !== false ) { $tries[] = str_replace( '{q}', $q, strpos( $custom, 'http' ) === 0 ? $custom : $base . ltrim( $custom, '/' ) ); }
	if ( $year ) { $tries[] = $base . '?s=' . rawurlencode( trim( $title ) . ' (' . $year . ')' ); }
	$tries[] = $base . '?s=' . $q;
	$tries[] = $base . 'search/' . $q;
	$tries[] = $base . '?s=' . rawurlencode( $title );
	$host = preg_replace( '/^www\./', '', (string) wp_parse_url( $base, PHP_URL_HOST ) );
	$diag = array();
	$best = ''; $score = 0; $bt = '';
	foreach ( array_unique( $tries ) as $u ) {
		$html = imwbd_fj_get( $u );
		if ( is_wp_error( $html ) ) { $diag[] = $html->get_error_message(); continue; }
		if ( preg_match( '/just a moment|cf-browser-verification|challenge-platform|attention required|checking your browser/i', $html ) ) { $diag[] = 'blocked by bot protection (Cloudflare)'; continue; }
		$dom = imwbd_fj_dom( $html );
		if ( ! $dom ) { return new WP_Error( 'imwbd_fj_dom', 'PHP DOM extension missing' ); }
		$n = 0; $seen = array();
		foreach ( $dom->getElementsByTagName( 'a' ) as $a ) {
			$href = imwbd_fj_abs( trim( $a->getAttribute( 'href' ) ), $base );
			if ( ! $href || isset( $seen[ $href ] ) ) { continue; }
			if ( preg_replace( '/^www\./', '', (string) wp_parse_url( $href, PHP_URL_HOST ) ) !== $host ) { continue; }
			if ( preg_match( '#/(category|tag|genre|genres|page|author|wp-content|wp-login|feed|search)(/|$)#i', $href ) || rtrim( $href, '/' ) === rtrim( $base, '/' ) || strpos( $href, '?s=' ) !== false ) { continue; }
			$txt = $a->textContent . ' ' . $a->getAttribute( 'title' );
			foreach ( $a->getElementsByTagName( 'img' ) as $im ) { $txt .= ' ' . $im->getAttribute( 'alt' ); }
			$txt .= ' ' . str_replace( array( '-', '_', '/' ), ' ', (string) wp_parse_url( $href, PHP_URL_PATH ) );
			$seen[ $href ] = 1; $n++;
			$cand = imwbd_fj_norm( $txt, $keepy );
			if ( $cand === '' ) { continue; }
			$wl = array_filter( explode( ' ', $want ), function ( $w ) { return strlen( $w ) > 1; } );
			$hit = 0; foreach ( $wl as $w ) { if ( strpos( ' ' . $cand . ' ', ' ' . $w . ' ' ) !== false ) { $hit++; } }
			$pct = $wl ? ( $hit / count( $wl ) ) * 100 : 0;
			if ( strpos( $cand, $want ) !== false ) { $pct = max( $pct, 95 ); }
			if ( $year && strpos( $txt, (string) $year ) !== false ) { $pct += 5; }
			if ( $pct > $score ) { $score = $pct; $best = $href; $bt = trim( mb_substr( $txt, 0, 60 ) ); }
		}
		$ttl = preg_match( '#<title>(.*?)</title>#is', $html, $m ) ? trim( wp_strip_all_tags( $m[1] ) ) : '';
		$diag[] = 'search "' . $u . '": ' . $n . ' post links, page title "' . mb_substr( $ttl, 0, 50 ) . '"';
		if ( $score >= 70 ) { break; }
	}
	if ( $best === '' || $score < 70 ) {
		return new WP_Error( 'imwbd_fj_none', 'No matching post found on the source site. Looked for "' . $want . '". ' . ( $best ? 'Closest: ' . $bt . ' (' . round( $score ) . '%). ' : '' ) . implode( ' | ', $diag ) );
	}
	return $best;
}

function imwbd_fj_abs( $href, $base ) {
	if ( preg_match( '#^(javascript:|mailto:|tel:|\#)#i', $href ) ) { return ''; }
	if ( preg_match( '#^https?://#i', $href ) ) { return $href; }
	if ( strpos( $href, '//' ) === 0 ) { return 'https:' . $href; }
	$p = wp_parse_url( $base );
	if ( strpos( $href, '/' ) === 0 ) { return $p['scheme'] . '://' . $p['host'] . $href; }
	return $base . ltrim( $href, './' );
}

/** Read download links from a source post page. */
function imwbd_fj_skip_node( $n ) {
	for ( $i = 0; $i < 12 && $n && $n->nodeType === XML_ELEMENT_NODE; $i++, $n = $n->parentNode ) {
		if ( in_array( strtolower( $n->nodeName ), array( 'header', 'nav', 'footer', 'aside' ), true ) ) { return true; }
		if ( preg_match( '/(^|[\s_-])(menu|navbar|nav|footer|sidebar|similar|related|widget|breadcrumb|comment)([\s_-]|$)/i', $n->getAttribute( 'class' ) . ' ' . $n->getAttribute( 'id' ) ) ) { return true; }
	}
	return false;
}
function imwbd_fj_extract( $page_url, $table_only = false ) {
	$html = imwbd_fj_get( $page_url );
	if ( is_wp_error( $html ) ) { return $html; }
	$dom = imwbd_fj_dom( $html );
	if ( ! $dom ) { return new WP_Error( 'imwbd_fj_dom', 'PHP DOM extension missing' ); }
	$xp   = new DOMXPath( $dom );
	$host = preg_replace( '/^www\./', '', (string) wp_parse_url( $page_url, PHP_URL_HOST ) );
	$out = array(); $seen = array();
	$dlhost = '#(drive\.google|gdrive|mega\.nz|mega\.io|mediafire|pixeldrain|gofile|terabox|1fichier|uptobox|dropbox|workers\.dev|hubcloud|gdtot|filepress|katdrive|drivebot|racaty|krakenfiles|streamtape|dood|zippyshare|send\.cm|doodstream|filemoon|vcloud|drivehub|hubdrive)#i';
	$qre = '/(2160|1080|720|480|360)p|\d\s?(?:gb|mb)/i';
	$add = function ( $href, $txt, $ctx ) use ( &$out, &$seen ) {
		if ( ! $href || isset( $seen[ $href ] ) || count( $out ) >= 40 ) { return; }
		if ( preg_match( '#(facebook\.com|twitter\.com|x\.com/|telegram\.me|t\.me/|whatsapp|pinterest|youtube\.com|youtu\.be|imdb\.com|themoviedb|messenger|instagram)#i', $href ) ) { return; }
		$seen[ $href ] = 1;
		$ctx = trim( preg_replace( '/\s+/', ' ', $ctx . ' ' . $txt ) );
		$q = preg_match( '/(2160|1080|720|480|360)p/i', $ctx, $m ) ? $m[1] . 'p' : '';
		$s = preg_match( '/(\d+(?:\.\d+)?)\s?(GB|MB)/i', $ctx, $m ) ? strtoupper( $m[1] . ' ' . $m[2] ) : '';
		$l = preg_match( '/dual audio\s*[\(\[][^\)\]]{1,30}[\)\]]/i', $ctx, $m ) ? trim( $m[0] ) : ( preg_match( '/\b(dual audio|hindi|bangla|english|tamil|telugu)\b/i', $ctx, $m ) ? ucfirst( strtolower( $m[1] ) ) : '' );
		$lab = 'Download';
		$out[] = array( 'label' => sanitize_text_field( mb_substr( $lab, 0, 80 ) ), 'url' => esc_url_raw( $href ), 'quality' => $q, 'lang' => $l, 'size' => $s );
	};
	$total = 0; $rows = 0; $samples = array();
	// Pass 1: real tables with Quality / Language / Size columns (read by column header).
	foreach ( $xp->query( '//table' ) as $tb ) {
		if ( imwbd_fj_skip_node( $tb ) ) { continue; }
		$trs = $xp->query( './/tr', $tb );
		$map = array(); $start = 0;
		for ( $ri = 0; $ri < $trs->length && $ri < 3; $ri++ ) {
			$cells = $xp->query( './th|./td', $trs->item( $ri ) ); $hit = 0; $mp = array();
			for ( $ci = 0; $ci < $cells->length; $ci++ ) {
				$h = strtolower( trim( preg_replace( '/\s+/', ' ', $cells->item( $ci )->textContent ) ) );
				if ( strpos( $h, 'quality' ) !== false ) { $mp['q'] = $ci; $hit++; }
				elseif ( strpos( $h, 'lang' ) !== false ) { $mp['l'] = $ci; $hit++; }
				elseif ( strpos( $h, 'size' ) !== false ) { $mp['s'] = $ci; $hit++; }
				elseif ( preg_match( '/^(link|links|option|options|download|server)/', $h ) ) { $mp['k'] = $ci; $hit++; }
			}
			if ( $hit >= 2 ) { $map = $mp; $start = $ri + 1; break; }
		}
		if ( ! $map ) { continue; }
		$clean = function ( $v ) { $v = trim( preg_replace( '/\s+/', ' ', (string) $v ) ); return preg_match( '/^[-\x{2013}\x{2014}\s]*$/u', $v ) ? '' : mb_substr( $v, 0, 40 ); };
		for ( $ri = $start; $ri < $trs->length; $ri++ ) {
			$tr = $trs->item( $ri );
			$cells = $xp->query( './td|./th', $tr );
			if ( $cells->length < 2 ) { continue; }
			$scope = ( isset( $map['k'] ) && $cells->item( $map['k'] ) ) ? $cells->item( $map['k'] ) : $tr;
			$an = $xp->query( './/a[@href]', $scope );
			if ( ! $an->length ) { continue; }
			$href = imwbd_fj_abs( trim( $an->item( 0 )->getAttribute( 'href' ) ), $page_url );
			if ( ! $href || isset( $seen[ $href ] ) || preg_match( '#(facebook\.com|twitter\.com|t\.me/|telegram\.me|whatsapp|pinterest|youtube|imdb\.com)#i', $href ) ) { continue; }
			$seen[ $href ] = 1;
			$qv = isset( $map['q'], $cells ) && $cells->item( $map['q'] ) ? $clean( $cells->item( $map['q'] )->textContent ) : '';
			$lv = isset( $map['l'] ) && $cells->item( $map['l'] ) ? $clean( $cells->item( $map['l'] )->textContent ) : '';
			$sv = isset( $map['s'] ) && $cells->item( $map['s'] ) ? $clean( $cells->item( $map['s'] )->textContent ) : '';
			if ( preg_match( '/(2160|1080|720|480|360)p/i', $qv, $m ) ) { $qv = $m[1] . 'p'; }
			if ( $sv !== '' ) { $sv = preg_match( '/(\d+(?:\.\d+)?)\s?(GB|MB)/i', $sv, $m ) ? strtoupper( $m[1] . ' ' . $m[2] ) : ''; }
			$out[] = array( 'label' => 'Download', 'url' => esc_url_raw( $href ), 'quality' => sanitize_text_field( $qv ), 'lang' => sanitize_text_field( $lv ), 'size' => $sv );
			if ( count( $out ) >= 40 ) { break; }
		}
		if ( $out ) { return $out; }
	}
	if ( $table_only ) { return new WP_Error( 'imwbd_fj_notable', 'No links table on this page' ); }
	foreach ( $xp->query( '//a | //*[@data-href or @data-url or @data-link or @data-link-url]' ) as $a ) {
		$total++;
		if ( imwbd_fj_skip_node( $a ) ) { continue; }
		$raw = trim( $a->getAttribute( 'href' ) );
		foreach ( array( 'data-href', 'data-url', 'data-link', 'data-link-url' ) as $at ) { if ( ( $raw === '' || $raw === '#' ) && $a->getAttribute( $at ) ) { $raw = trim( $a->getAttribute( $at ) ); } }
		$href = imwbd_fj_abs( $raw, $page_url );
		if ( ! $href ) { continue; }
		$h    = preg_replace( '/^www\./', '', (string) wp_parse_url( $href, PHP_URL_HOST ) );
		$txt  = trim( preg_replace( '/\s+/', ' ', $a->textContent ) );
		// Context: smallest parent block that also holds quality / size / language (a table row or a card).
		$ctx = ''; $in_row = false;
		$ctxre = '/(2160|1080|720|480|360)p|\d\s?(?:gb|mb)|dual audio|hindi|bangla/i';
		for ( $n = $a->parentNode, $i = 0; $n && $i < 7 && $n->nodeType === XML_ELEMENT_NODE; $n = $n->parentNode, $i++ ) {
			if ( in_array( strtolower( $n->nodeName ), array( 'body', 'html', 'main', 'section', 'article' ), true ) ) { break; }
			$c = trim( preg_replace( '/\s+/', ' ', $n->textContent ) );
			if ( strlen( $c ) < 300 && preg_match( $ctxre, $c ) ) { $ctx = $c; $in_row = true; $rows++; break; }
		}
		$same = ( $h === $host );
		if ( $same && count( $samples ) < 4 ) { $samples[] = $href; }
		$redir = preg_match( '#/(links?|go|dl|download|downloads|file|get|redirect|out|goto|view)/#i', $href );
		if ( $same && ! $redir && ! preg_match( '/^(download|get|click|link|go)\b/i', $txt ) ) { continue; }
		$is_dl = preg_match( $dlhost, $href ) || preg_match( '/download/i', $txt ) || $redir;
		if ( $in_row || $is_dl ) { $add( $href, $txt, $ctx ); }
	}
	// Fallback: links buried in inline scripts / JSON.
	if ( ! $out && preg_match_all( '#https?:\\\\?/\\\\?/[^\s"\'<>\\\\]+(?:\\\\/[^\s"\'<>\\\\]*)*#i', $html, $mm ) ) {
		foreach ( $mm[0] as $u ) {
			$u = str_replace( '\\/', '/', $u );
			if ( preg_match( $dlhost, $u ) ) { $add( $u, '', '' ); }
		}
	}
	if ( ! $out ) {
		$dl = stripos( $html, 'download' ) !== false ? 'yes' : 'no';
		return new WP_Error( 'imwbd_fj_nolinks', 'Matching post found (' . $page_url . ') but no download links in it. Page: ' . strlen( $html ) . ' bytes, ' . $total . ' links, ' . $rows . ' quality rows, word "download" in HTML: ' . $dl . ( $samples ? ', sample hrefs: ' . implode( ' , ', $samples ) : '' ) . ( $total < 15 || $dl === 'no' ? '. The links may be loaded by JavaScript after the page opens' : '' ) );
	}
	return $out;
}

/** Some sites keep only a "Get Download Links" button on the post page and the real links on a sub-domain page (e.g. archive.site.com). Follow it. */
function imwbd_fj_follow( $links, $page ) {
	if ( ! is_array( $links ) || ! $links || count( $links ) > 3 ) { return $links; }
	$ph = strtolower( (string) wp_parse_url( $page, PHP_URL_HOST ) );
	$pp = explode( '.', preg_replace( '/^www\./', '', $ph ) );
	$root = implode( '.', array_slice( $pp, -2 ) );
	foreach ( $links as $l ) {
		$h = strtolower( (string) wp_parse_url( $l['url'], PHP_URL_HOST ) );
		if ( $h === '' || $h === $ph || $h === 'www.' . $ph || substr( $h, -strlen( $root ) - 1 ) !== '.' . $root ) { continue; }
		$more = imwbd_fj_extract( $l['url'] );
		if ( ! is_wp_error( $more ) && $more ) { return $more; }
	}
	return $links;
}

/** Main: fetch + save for one post. Returns number of links or WP_Error. */
/** Episode list of a series page: array of {s, e, url}. Only episodes of this same series are kept. */
function imwbd_fj_eps( $page_url ) {
	$GLOBALS['imwbd_fj_eps_diag'] = '';
	$html = imwbd_fj_get( $page_url );
	if ( is_wp_error( $html ) ) { return $html; }
	$dom = imwbd_fj_dom( $html );
	if ( ! $dom ) { return array(); }
	$host = preg_replace( '/^www\./', '', (string) wp_parse_url( $page_url, PHP_URL_HOST ) );
	$slug = basename( untrailingslashit( (string) wp_parse_url( $page_url, PHP_URL_PATH ) ) );
	$key  = preg_replace( '/-(series|seasons?|download\w*|downlo\w*|dl|complete|all|web|hd)(-.*)?$/i', '', $slug );
	$key  = $key !== '' ? $key : $slug;
	$eps = array(); $seen = array(); $near = array();
	foreach ( $dom->getElementsByTagName( 'a' ) as $a ) {
		$href = imwbd_fj_abs( trim( $a->getAttribute( 'href' ) ), $page_url );
		if ( ! $href || isset( $seen[ $href ] ) ) { continue; }
		if ( preg_replace( '/^www\./', '', (string) wp_parse_url( $href, PHP_URL_HOST ) ) !== $host ) { continue; }
		$path = (string) wp_parse_url( $href, PHP_URL_PATH );
		$last = basename( untrailingslashit( $path ) );
		$txt  = trim( preg_replace( '/\s+/', ' ', $a->textContent ) );
		$is_ep = preg_match( '#/episodes?/#i', $path ) || preg_match( '/^\d+\s*-\s*\d+/', $txt ) || preg_match( '/\d+x\d+|s\d+x?e\d+/i', $last );
		if ( $is_ep && count( $near ) < 5 ) { $near[] = $href; }
		if ( ! $is_ep || $last === $slug ) { continue; }
		if ( $key !== '' && strpos( $last, $key ) !== 0 && strpos( $path, '/' . $slug . '/' ) === false && strpos( $path, '/' . $key . '/' ) === false ) { continue; }
		$suffix = ltrim( substr( $last, strlen( $key ) ), '-' );
		$sn = $en = $en2 = 0; $pack = 0;
		if ( preg_match( '/^s(?:eason)?-?0*(\d+)-?(?:ep?|episodes?)-?0*(\d+)-0*(\d+)$/i', $suffix, $m ) ) { $sn = (int) $m[1]; $en = (int) $m[2]; $en2 = (int) $m[3]; $pack = 1; }
		elseif ( preg_match( '/^s(?:eason)?-?0*(\d+)-?(?:complete|full|pack|all)/i', $suffix, $m ) ) { $sn = (int) $m[1]; $pack = 1; }
		elseif ( preg_match( '/(\d+)x(\d+)$/i', $suffix, $m ) || preg_match( '/s(\d+)x?e(\d+)$/i', $suffix, $m ) || preg_match( '/season-?(\d+)-?episode-?(\d+)$/i', $suffix, $m ) || preg_match( '/^(\d+)-(\d+)$/', $suffix, $m ) ) { $sn = (int) $m[1]; $en = (int) $m[2]; }
		elseif ( preg_match( '/^\s*(\d+)\s*-\s*(\d+)/', $txt, $m ) ) { $sn = (int) $m[1]; $en = (int) $m[2]; }
		else { continue; }
		$seen[ $href ] = 1;
		$eps[] = array( 's' => $sn, 'e' => $en, 'e2' => $en2, 'pack' => $pack, 'url' => esc_url_raw( $href ) );
		if ( count( $eps ) >= 300 ) { break; }
	}
	usort( $eps, function ( $x, $y ) { return $x['s'] === $y['s'] ? $x['e'] - $y['e'] : $x['s'] - $y['s']; } );
	if ( ! $eps ) { $GLOBALS['imwbd_fj_eps_diag'] = ' | Series check: 0 episode links (series slug "' . $slug . '"' . ( $near ? ', episode-like hrefs: ' . implode( ' , ', $near ) : ', no episode-like links in page' ) . ')'; }
	return $eps;
}

/** Fetch the next few episodes of a queued series. Returns progress. */
function imwbd_fj_series_step( $post_id, $batch = 3 ) {
	$q = get_post_meta( $post_id, '_imwbd_fj_q', true );
	if ( ! is_array( $q ) || ! $q ) { return array( 'done' => true, 'i' => 0, 'total' => 0, 'added' => 0, 'miss' => 0 ); }
	if ( function_exists( 'set_time_limit' ) ) { @set_time_limit( 120 ); }
	$i     = (int) get_post_meta( $post_id, '_imwbd_fj_i', true );
	$miss  = (int) get_post_meta( $post_id, '_imwbd_fj_miss', true );
	$total = count( $q );
	$links = array_values( array_filter( (array) get_post_meta( $post_id, '_imwbd_links', true ), 'is_array' ) );
	$added = 0;
	for ( $n = 0; $n < $batch && $i < $total; $n++, $i++ ) {
		$ep  = $q[ $i ];
		$res = imwbd_fj_extract( $ep['url'], true );
		if ( is_wp_error( $res ) ) { $miss++; continue; }
		if ( ! empty( $ep['pack'] ) ) { $tag = ! empty( $ep['e2'] ) ? sprintf( 'S%02d E%02d-E%02d', $ep['s'], $ep['e'], $ep['e2'] ) : sprintf( 'S%02d Complete', $ep['s'] ); }
		else { $tag = sprintf( 'S%02dE%02d', $ep['s'], $ep['e'] ); }
		$have = array();
		foreach ( $links as $x ) { if ( ! empty( $x['url'] ) ) { $have[ $x['url'] ] = 1; } }
		foreach ( $res as $l ) { if ( isset( $have[ $l['url'] ] ) ) { continue; } $l['label'] = $tag . ' - Download'; $links[] = $l; $added++; }
	}
	update_post_meta( $post_id, '_imwbd_links', $links );
	update_post_meta( $post_id, '_imwbd_fj_i', $i );
	update_post_meta( $post_id, '_imwbd_fj_miss', $miss );
	$done = $i >= $total;
	if ( $done ) {
		delete_post_meta( $post_id, '_imwbd_fj_q' ); delete_post_meta( $post_id, '_imwbd_fj_i' ); delete_post_meta( $post_id, '_imwbd_fj_miss' );
		if ( ! array_filter( $links ) ) {
			// Not one link on this source: try the next source site.
			update_post_meta( $post_id, '_imwbd_fj_status', 'No links on ' . (string) get_post_meta( $post_id, '_imwbd_fj_src', true ) . ' (' . $miss . ' of ' . $total . ' episode pages empty)' );
			$r = imwbd_fj_sync( $post_id, true, 'manual', true );
			if ( ! is_wp_error( $r ) && ! empty( $r['episodes'] ) ) {
				if ( function_exists( 'imwbd_fj_bg' ) ) { wp_schedule_single_event( time() + 5, 'imwbd_fj_continue', array( (int) $post_id ) ); }
				return array( 'done' => false, 'i' => 0, 'total' => (int) $r['episodes'], 'added' => 0, 'miss' => 0 );
			}
			if ( ! is_wp_error( $r ) ) { $done = true; }
		} else {
			update_post_meta( $post_id, '_imwbd_fj_status', 'OK ' . $total . ' episodes (' . $miss . ' without links) ' . current_time( 'mysql' ) );
			imwbd_retitle_from_links( $post_id );
			if ( function_exists( 'imwbd_recat_post' ) ) { imwbd_recat_post( $post_id ); }
		}
	}
	if ( function_exists( 'imwbd_sh_pregen' ) ) { imwbd_sh_pregen( $post_id ); }
	return array( 'done' => $done, 'i' => $i, 'total' => $total, 'added' => $added, 'miss' => $miss );
}

/* Background continuation for series (WP-Cron), a few episodes at a time */
add_action( 'imwbd_fj_continue', function ( $post_id ) {
	$r = imwbd_fj_series_step( (int) $post_id, 3 );
	if ( empty( $r['done'] ) ) { wp_schedule_single_event( time() + 15, 'imwbd_fj_continue', array( (int) $post_id ) ); }
} );

function imwbd_fj_msg( $r ) {
	if ( ! empty( $r['episodes'] ) ) { return $r['episodes'] . ' episodes found, links are being fetched'; }
	return ( isset( $r['links'] ) ? $r['links'] : 0 ) . ' links added';
}

/** Main: fetch + save for one post. Returns array( links, episodes ) or WP_Error. $mode: 'cron' (series continue in background) or 'manual' (caller runs the steps). */
function imwbd_fj_sync( $post_id, $force = false, $mode = 'cron', $resume = false ) {
	$post = get_post( $post_id );
	if ( ! $post ) { return new WP_Error( 'imwbd_fj_post', 'Post not found' ); }
	$existing = array_filter( (array) get_post_meta( $post_id, '_imwbd_links', true ), 'is_array' );
	if ( $existing && ! $force ) { return array( 'links' => count( $existing ), 'episodes' => 0 ); }
	$q = get_post_meta( $post_id, '_imwbd_fj_q', true );
	if ( ! $force && is_array( $q ) && $q ) { return array( 'links' => 0, 'episodes' => count( $q ) ); }
	$title = preg_replace( '/\s*\((19|20)\d{2}\)?.*$/', '', $post->post_title );
	$title = $title !== '' ? $title : $post->post_title;
	$year  = (string) get_post_meta( $post_id, '_imwbd_year', true );
	// $resume: a series found nothing on the previous source -> continue with the sources not tried yet.
	if ( ! $resume ) { delete_post_meta( $post_id, '_imwbd_fj_tried' ); }
	$tried = $resume ? (array) get_post_meta( $post_id, '_imwbd_fj_tried', true ) : array();
	$errs = $resume ? array( (string) get_post_meta( $post_id, '_imwbd_fj_status', true ) ) : array();
	$srcs = imwbd_fj_ordered_sources( $post_id );
	foreach ( $srcs as $src_i ) {
		list( $base, $csearch ) = $src_i;
		if ( in_array( $base, $tried, true ) ) { continue; }
		$host = preg_replace( '/^www\./', '', (string) wp_parse_url( $base, PHP_URL_HOST ) );
		$page = imwbd_fj_find( $title, $year, $base, $csearch );
		if ( is_wp_error( $page ) ) { $errs[] = '[' . $host . '] ' . $page->get_error_message(); continue; }
		if ( $post->post_type === 'tvshows' ) {
			$eps = imwbd_fj_eps( $page );
			if ( ! is_wp_error( $eps ) && $eps ) {
				update_post_meta( $post_id, '_imwbd_fj_src', esc_url_raw( $page ) );
				update_post_meta( $post_id, '_imwbd_fj_tried', array_merge( $tried, array( $base ) ) );
				wp_clear_scheduled_hook( 'imwbd_fj_continue', array( (int) $post_id ) );
				update_post_meta( $post_id, '_imwbd_links', array() );
				update_post_meta( $post_id, '_imwbd_fj_q', $eps );
				update_post_meta( $post_id, '_imwbd_fj_i', 0 );
				update_post_meta( $post_id, '_imwbd_fj_miss', 0 );
				update_post_meta( $post_id, '_imwbd_fj_status', 'Series: ' . count( $eps ) . ' episodes queued (' . $host . ')' . ( $errs && ! $resume ? ' | skipped: ' . mb_substr( implode( ' || ', $errs ), 0, 700 ) : '' ) );
				if ( $mode === 'cron' ) { wp_schedule_single_event( time() + 5, 'imwbd_fj_continue', array( (int) $post_id ) ); }
				return array( 'links' => 0, 'episodes' => count( $eps ) );
			}
		}
		$links = imwbd_fj_extract( $page );
		if ( is_wp_error( $links ) ) {
			$errs[] = '[' . $host . '] ' . $links->get_error_message() . ( $post->post_type === 'tvshows' && ! empty( $GLOBALS['imwbd_fj_eps_diag'] ) ? $GLOBALS['imwbd_fj_eps_diag'] : '' );
			continue;
		}
		$links = imwbd_fj_follow( $links, $page );
		update_post_meta( $post_id, '_imwbd_fj_src', esc_url_raw( $page ) );
		wp_clear_scheduled_hook( 'imwbd_fj_continue', array( (int) $post_id ) );
		update_post_meta( $post_id, '_imwbd_links', $links );
		update_post_meta( $post_id, '_imwbd_fj_status', 'OK ' . $host . ' ' . current_time( 'mysql' ) . ( $errs && ! $resume ? ' | skipped: ' . mb_substr( implode( ' || ', $errs ), 0, 700 ) : '' ) );
		imwbd_retitle_from_links( $post_id );
		if ( function_exists( 'imwbd_recat_post' ) ) { imwbd_recat_post( $post_id ); }
		if ( function_exists( 'imwbd_sh_pregen' ) ) { imwbd_sh_pregen( $post_id ); }
		return array( 'links' => count( $links ), 'episodes' => 0 );
	}
	$msg = $errs ? implode( ' || ', $errs ) : 'Link source URL is empty';
	update_post_meta( $post_id, '_imwbd_fj_status', $msg );
	return new WP_Error( 'imwbd_fj_nolinks', $msg );
}

/* After every import / re-fetch: the title ending follows the links already on the post (runs even when links were not re-fetched). */
add_action( 'imwbd_after_import', function ( $post_id ) { imwbd_retitle_from_links( $post_id ); }, 30 );

/* Auto: right after every import */
add_action( 'imwbd_after_import', function ( $post_id ) {
	if ( imwbd_opt( 'fj_auto', '1' ) !== '1' ) { return; }
	$r = imwbd_fj_sync( $post_id, false );
	// Series: do not wait for WP-Cron (it may never run during an import). Fetch episodes right now within a time budget; the rest continues in the background.
	if ( ! is_wp_error( $r ) && ! empty( $r['episodes'] ) && get_post_type( $post_id ) === 'tvshows' ) {
		$t0 = microtime( true );
		do { $st = imwbd_fj_series_step( $post_id, 2 ); } while ( empty( $st['done'] ) && ( microtime( true ) - $t0 ) < 20 );
		if ( ! empty( $st['done'] ) ) { wp_clear_scheduled_hook( 'imwbd_fj_continue', array( (int) $post_id ) ); }
		else { imwbd_fj_bg( $post_id ); }
	}
} );

/** Keep fetching the remaining episodes after the page response is already sent (needs FastCGI / LiteSpeed; otherwise the admin tick below does it). */
function imwbd_fj_bg( $post_id ) {
	static $reg = array();
	if ( isset( $reg[ $post_id ] ) || ( ! function_exists( 'fastcgi_finish_request' ) && ! function_exists( 'litespeed_finish_request' ) ) ) { return; }
	$reg[ $post_id ] = 1;
	register_shutdown_function( function () use ( $post_id ) {
		ignore_user_abort( true );
		if ( function_exists( 'fastcgi_finish_request' ) ) { fastcgi_finish_request(); } else { litespeed_finish_request(); }
		if ( function_exists( 'set_time_limit' ) ) { @set_time_limit( 300 ); }
		$t0 = microtime( true );
		do { $st = imwbd_fj_series_step( $post_id, 2 ); } while ( empty( $st['done'] ) && ( microtime( true ) - $t0 ) < 240 );
	} );
}

/* Safety net: WP-Cron often never fires, so every few seconds of admin activity advances one pending series by a small batch. */
add_action( 'admin_init', function () {
	if ( wp_doing_ajax() && isset( $_REQUEST['action'] ) && strpos( (string) $_REQUEST['action'], 'imwbd_' ) === 0 ) { return; }
	if ( get_transient( 'imwbd_fj_tick' ) ) { return; }
	set_transient( 'imwbd_fj_tick', 1, 8 );
	$ids = get_posts( array( 'post_type' => 'tvshows', 'post_status' => 'any', 'posts_per_page' => 1, 'fields' => 'ids', 'meta_key' => '_imwbd_fj_q', 'no_found_rows' => true ) );
	if ( $ids ) { imwbd_fj_series_step( (int) $ids[0], 2 ); }
} );

/* Auto: when a post with empty links is published */
add_action( 'transition_post_status', function ( $new, $old, $post ) {
	if ( $new !== 'publish' || $old === 'publish' || ! in_array( $post->post_type, array( 'movies', 'tvshows' ), true ) ) { return; }
	if ( imwbd_opt( 'fj_auto', '1' ) === '1' ) { imwbd_fj_sync( $post->ID, false ); }
}, 20, 3 );

/* Manual button in the Links box (edit screen) */
add_action( 'add_meta_boxes', function () {
	foreach ( array( 'movies', 'tvshows' ) as $pt ) {
		add_meta_box( 'imwbd_fj', __( 'Auto links from source', 'imwbd' ), function ( $post ) {
			$st = get_post_meta( $post->ID, '_imwbd_fj_status', true );
			$src = get_post_meta( $post->ID, '_imwbd_fj_src', true );
			echo '<p><button type="button" class="button button-primary" id="imwbd-fj-go" data-id="' . (int) $post->ID . '" data-n="' . esc_attr( wp_create_nonce( 'imwbd_fj' ) ) . '">' . esc_html__( 'Fetch links now (replaces current links)', 'imwbd' ) . '</button> <span id="imwbd-fj-msg"></span></p>';
			echo '<p class="description">' . esc_html( 'Anime: ' . ( imwbd_is_anime( $post->ID ) ? 'yes' : 'no' ) . ' | Search order: ' . implode( ' > ', array_map( function ( $x ) { return preg_replace( '#^https?://(www\\.)?#', '', rtrim( $x[0], '/' ) ) . ( ! empty( $x[2] ) ? ' (anime)' : '' ); }, imwbd_fj_ordered_sources( $post->ID ) ) ) ) . '<br>' . ( $src ? ' &rarr; ' . esc_html( $src ) : '' ) . ( $st ? ' | ' . esc_html( $st ) : '' ) . '</p>';
			echo '<script>document.getElementById("imwbd-fj-go").onclick=function(){var b=this,m=document.getElementById("imwbd-fj-msg");m.textContent="...";var f=new FormData();f.append("action","imwbd_fj");f.append("id",b.dataset.id);f.append("_n",b.dataset.n);fetch(ajaxurl,{method:"POST",body:f,credentials:"same-origin"}).then(function(r){return r.json()}).then(function(j){m.textContent=j.data.msg;if(j.success){setTimeout(function(){location.reload()},900)}}).catch(function(){m.textContent="Error"})};</script>';
		}, $pt, 'side', 'default' );
	}
} );
add_action( 'wp_ajax_imwbd_fj', function () {
	check_ajax_referer( 'imwbd_fj', '_n' );
	$id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
	if ( ! $id || ! current_user_can( 'edit_post', $id ) ) { wp_send_json_error( array( 'msg' => 'Not allowed' ) ); }
	$r = imwbd_fj_sync( $id, true );
	if ( is_wp_error( $r ) ) { wp_send_json_error( array( 'msg' => $r->get_error_message() ) ); }
	wp_send_json_success( array( 'msg' => imwbd_fj_msg( $r ) ) );
} );
