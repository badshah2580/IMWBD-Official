<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Header menu: Movies (categories), Genres, Special Categories.
 * Every item is a term; the terms are created once per theme version so no link gives a 404.
 */
function imwbd_menu_sections() {
	return array(
		array(
			'title' => __( 'Movies', 'imwbd' ), 'tax' => 'collections', 'cols' => 3,
			'items' => array( 'DC, Marvel or Superhero Movies & TV Series', 'Oscar Winning Movies', 'Bollywood Hindi', 'English (Hollywood)', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Korean', 'Japanese & Chinese', 'Turkish', 'Spanish', 'Dual Audio', 'Hindi Dubbed', 'HEVC Collection', 'Tv & Web Series', 'Pakistani Movies', 'TV Show', 'Others' ),
		),
		array(
			'title' => __( 'Genres', 'imwbd' ), 'tax' => 'genres', 'cols' => 3,
			'items' => array( 'Anime', 'Animation & Cartoon Movies', 'Action', 'Adventure', 'Biography', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Fantasy', 'Horror', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Thriller', 'Sports', 'War', 'Western' ),
		),
		array(
			'title' => __( 'Special Categories', 'imwbd' ), 'tax' => 'collections', 'cols' => 1,
			'items' => array( 'IMDb Top 250 Movies', 'Oscar Winning Movies', 'DC, Marvel or Superhero Movies & TV Series' ),
		),
	);
}

function imwbd_menu_url( $name, $tax ) {
	$t = term_exists( $name, $tax );
	if ( $t ) {
		$l = get_term_link( (int) ( is_array( $t ) ? $t['term_id'] : $t ), $tax );
		if ( ! is_wp_error( $l ) ) { return $l; }
	}
	return '#';
}

/* Create the menu terms once per theme version (existing ones are kept as they are). */
add_action( 'init', function () {
	$v = wp_get_theme()->get( 'Version' );
	if ( get_option( 'imwbd_menu_seed' ) === $v ) { return; }
	foreach ( imwbd_menu_sections() as $sec ) {
		foreach ( $sec['items'] as $name ) {
			if ( ! term_exists( $name, $sec['tax'] ) ) { wp_insert_term( $name, $sec['tax'] ); }
		}
	}
	update_option( 'imwbd_menu_seed', $v );
}, 100 );

/* One time: posts imported before the new menu get the matching menu genres (Animation -> Animation & Cartoon Movies + Anime, Science Fiction -> Sci-Fi ...) and series go to Tv & Web Series. */
add_action( 'init', function () {
	if ( get_option( 'imwbd_menu_migrated' ) === '1' || ! function_exists( 'imwbd_map_genres' ) ) { return; }
	$ids = get_posts( array( 'post_type' => array( 'movies', 'tvshows' ), 'post_status' => 'any', 'numberposts' => 1000, 'fields' => 'ids', 'no_found_rows' => true ) );
	foreach ( $ids as $id ) {
		$names = wp_get_post_terms( $id, 'genres', array( 'fields' => 'names' ) );
		if ( ! is_wp_error( $names ) && $names ) {
			$map = imwbd_map_genres( array_map( 'html_entity_decode', $names ), array() );
			if ( array_diff( $map, array_map( 'html_entity_decode', $names ) ) ) { wp_set_object_terms( $id, $map, 'genres', true ); }
		}
		if ( get_post_type( $id ) === 'tvshows' ) { wp_set_object_terms( $id, array( 'Tv & Web Series' ), 'collections', true ); }
	}
	update_option( 'imwbd_menu_migrated', '1' );
}, 101 );
