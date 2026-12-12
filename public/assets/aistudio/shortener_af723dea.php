<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Short link wrapper: every download link shown on a movie/series page goes through your
 * shortener site first (IMWBD > Options > Short link site). Short links are created once and cached per post.
 */

function imwbd_sh_call( $url ) {
	$tpl = trim( (string) imwbd_opt( 'sh_api', '' ) );
	$key = trim( (string) imwbd_opt( 'sh_key', '' ) );
	if ( $tpl === '' || strpos( $tpl, '{url}' ) === false ) { return ''; }
	$req = str_replace( array( '{key}', '{url}' ), array( rawurlencode( $key ), rawurlencode( $url ) ), $tpl );
	$r = wp_remote_get( $req, array( 'timeout' => 10, 'redirection' => 3, 'user-agent' => 'Mozilla/5.0 (compatible; IMWBD)' ) );
	if ( is_wp_error( $r ) ) { return ''; }
	$b = trim( (string) wp_remote_retrieve_body( $r ) );
	$j = json_decode( $b, true );
	if ( is_array( $j ) ) {
		foreach ( array( 'shortenedUrl', 'shortened_url', 'short_url', 'shortUrl', 'result_url', 'short' ) as $k ) {
			if ( ! empty( $j[ $k ] ) && is_string( $j[ $k ] ) && preg_match( '#^https?://#i', $j[ $k ] ) ) { return esc_url_raw( stripslashes( $j[ $k ] ) ); }
		}
		return '';
	}
	return ( preg_match( '#^https?://\S+$#', $b ) && $b !== $url ) ? esc_url_raw( $b ) : '';
}

/** Public URL for a download link: the short link when enabled (created and cached on first use), else the original. */
function imwbd_link_url( $url, $post_id = 0 ) {
	if ( imwbd_opt( 'sh_on', '0' ) !== '1' || ! $url ) { return $url; }
	$pid = $post_id ? $post_id : get_the_ID();
	if ( ! $pid ) { return $url; }
	$cache = get_post_meta( $pid, '_imwbd_short', true );
	$cache = is_array( $cache ) ? $cache : array();
	$k = md5( imwbd_opt( 'sh_api', '' ) . '|' . imwbd_opt( 'sh_key', '' ) . '|' . $url );
	if ( isset( $cache[ $k ] ) ) { return $cache[ $k ]; }
	$s = imwbd_sh_call( $url );
	if ( $s === '' ) { return $url; }
	$cache[ $k ] = $s;
	update_post_meta( $pid, '_imwbd_short', $cache );
	return $s;
}

function imwbd_sh_pregen( $post_id ) {
	if ( imwbd_opt( 'sh_on', '0' ) !== '1' ) { return; }
	foreach ( array_filter( (array) get_post_meta( $post_id, '_imwbd_links', true ), 'is_array' ) as $l ) {
		if ( ! empty( $l['url'] ) ) { imwbd_link_url( $l['url'], $post_id ); }
	}
}
add_action( 'save_post', function ( $post_id ) {
	if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_id ) ) { return; }
	if ( ! in_array( get_post_type( $post_id ), array( 'movies', 'tvshows' ), true ) ) { return; }
	imwbd_sh_pregen( $post_id );
}, 60 );
