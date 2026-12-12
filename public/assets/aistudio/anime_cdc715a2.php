<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Anime section: /anime/ lists every title in the Anime genre or Anime category, series and movies together.
 * Tabs: All / TV Series / Movies (?type=series|movies). Header menu link + "Latest Anime" row on the home page.
 */

function imwbd_anime_title() {
	$t = trim( (string) imwbd_opt( 'anime_title', 'Anime' ) );
	return $t !== '' ? $t : 'Anime';
}

function imwbd_anime_url( $type = '' ) {
	$u = get_option( 'permalink_structure' ) ? home_url( '/anime/' ) : home_url( '/?imwbd_anime=1' );
	return $type ? add_query_arg( 'type', $type, $u ) : $u;
}

function imwbd_anime_tax_query() {
	return array(
		'relation' => 'OR',
		array( 'taxonomy' => 'genres', 'field' => 'slug', 'terms' => array( 'anime' ) ),
		array( 'taxonomy' => 'collections', 'field' => 'slug', 'terms' => array( 'anime' ) ),
	);
}

function imwbd_is_anime_page() {
	return (bool) get_query_var( 'imwbd_anime' );
}

add_filter( 'query_vars', function ( $v ) { $v[] = 'imwbd_anime'; return $v; } );

add_action( 'init', function () {
	add_rewrite_rule( '^anime/page/([0-9]+)/?$', 'index.php?imwbd_anime=1&paged=$matches[1]', 'top' );
	add_rewrite_rule( '^anime/?$', 'index.php?imwbd_anime=1', 'top' );
	$v = wp_get_theme()->get( 'Version' );
	if ( get_option( 'imwbd_anime_rw' ) !== $v ) { flush_rewrite_rules( false ); update_option( 'imwbd_anime_rw', $v ); }
}, 20 );

add_action( 'pre_get_posts', function ( $q ) {
	if ( is_admin() || ! $q->is_main_query() || ! $q->get( 'imwbd_anime' ) ) { return; }
	$t  = isset( $_GET['type'] ) ? sanitize_key( wp_unslash( $_GET['type'] ) ) : '';
	$pt = $t === 'series' ? array( 'tvshows' ) : ( $t === 'movies' ? array( 'movies' ) : array( 'movies', 'tvshows' ) );
	$q->set( 'post_type', $pt );
	$q->set( 'tax_query', imwbd_anime_tax_query() );
	$q->set( 'posts_per_page', 20 );
	$q->is_home    = false;
	$q->is_archive = true;
	$q->is_404     = false;
}, 5 );

add_filter( 'template_include', function ( $tpl ) {
	if ( imwbd_is_anime_page() ) {
		$f = get_template_directory() . '/archive-anime.php';
		if ( file_exists( $f ) ) { return $f; }
	}
	return $tpl;
}, 99 );

add_filter( 'document_title_parts', function ( $p ) {
	if ( imwbd_is_anime_page() ) { $p['title'] = imwbd_anime_title(); }
	return $p;
} );

add_filter( 'body_class', function ( $c ) {
	if ( imwbd_is_anime_page() ) { $c[] = 'anime-page'; }
	return $c;
} );

/* Every link to the Anime genre / category (menu, sidebar, genre chips on a movie page) goes to the Anime section. */
add_filter( 'term_link', function ( $url, $term, $tax ) {
	if ( in_array( $tax, array( 'genres', 'collections' ), true ) && isset( $term->slug ) && $term->slug === 'anime' ) { return imwbd_anime_url(); }
	return $url;
}, 10, 3 );

/* WP admin: IMWBD > Anime opens the Control Center anime list. */
add_action( 'admin_menu', function () {
	$hook = add_submenu_page( 'imwbd-options', __( 'Anime', 'imwbd' ), __( 'Anime', 'imwbd' ), 'edit_posts', 'imwbd-anime', '__return_null' );
	if ( $hook ) { add_action( 'load-' . $hook, function () { wp_safe_redirect( imwbd_cc_url( 'list/anime' ) ); exit; } ); }
}, 20 );

/* Anime is kept out of the Movies / TV & Web Series sections (home rows and the /movies/ and /tvshows/ archives) when this option is on. */
function imwbd_anime_split() {
	return imwbd_opt( 'anime_split', '1' ) === '1';
}
function imwbd_no_anime_tax_query() {
	return array(
		'relation' => 'AND',
		array( 'taxonomy' => 'genres', 'field' => 'slug', 'terms' => array( 'anime' ), 'operator' => 'NOT IN' ),
		array( 'taxonomy' => 'collections', 'field' => 'slug', 'terms' => array( 'anime' ), 'operator' => 'NOT IN' ),
	);
}
add_action( 'pre_get_posts', function ( $q ) {
	if ( is_admin() || ! $q->is_main_query() || ! imwbd_anime_split() || isset( $_GET['letter'] ) ) { return; }
	if ( $q->is_post_type_archive( array( 'movies', 'tvshows' ) ) ) {
		$tq = $q->get( 'tax_query' );
		$tq = is_array( $tq ) ? $tq : array();
		$tq[] = imwbd_no_anime_tax_query();
		$q->set( 'tax_query', $tq );
	}
}, 20 );
