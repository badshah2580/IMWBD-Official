<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Auto categories: every movie / series is put into the menu categories (Movies + Special Categories) by itself,
 * so each category page lists all matching titles, like the Genres do.
 * Rules (additive, nothing is removed): original language, series, Dual Audio / Hindi Dubbed (from the links),
 * quality label / title words (Dual Audio, Hindi Dubbed, HEVC), superhero titles, and rating 8+ movies for IMDb Top 250.
 */

function imwbd_recat_post( $post_id ) {
	$post = get_post( $post_id );
	if ( ! $post || ! in_array( $post->post_type, array( 'movies', 'tvshows' ), true ) ) { return; }
	$tv = ( $post->post_type === 'tvshows' );
	$genres = wp_get_post_terms( $post_id, 'genres', array( 'fields' => 'names' ) );
	$genres = is_wp_error( $genres ) ? array() : array_map( 'html_entity_decode', $genres );
	$add = array();

	$ol = strtolower( trim( (string) get_post_meta( $post_id, '_imwbd_olang', true ) ) );
	if ( $ol === '' ) {
		// The script of the original title tells the original language (Devanagari = Hindi, Hangul = Korean ...).
		$orig = (string) get_post_meta( $post_id, '_imwbd_original', true );
		$scripts = array( 'Devanagari' => 'hi', 'Bengali' => 'bn', 'Tamil' => 'ta', 'Telugu' => 'te', 'Kannada' => 'kn', 'Malayalam' => 'ml', 'Hangul' => 'ko', 'Hiragana' => 'ja', 'Katakana' => 'ja', 'Han' => 'zh' );
		foreach ( $scripts as $sc => $code ) { if ( $orig !== '' && @preg_match( '/\p{' . $sc . '}/u', $orig ) === 1 ) { $ol = $code; break; } }
	}
	if ( $ol === '' ) {
		$first = strtolower( trim( strtok( (string) get_post_meta( $post_id, '_imwbd_language', true ), ',' ) ) );
		$byname = array( 'hindi' => 'hi', 'english' => 'en', 'bengali' => 'bn', 'bangla' => 'bn', 'tamil' => 'ta', 'telugu' => 'te', 'malayalam' => 'ml', 'kannada' => 'kn', 'korean' => 'ko', 'japanese' => 'ja', 'chinese' => 'zh', 'mandarin' => 'zh', 'cantonese' => 'zh', 'turkish' => 'tr', 'spanish' => 'es', 'urdu' => 'ur' );
		$ol = isset( $byname[ $first ] ) ? $byname[ $first ] : '';
	}
	$map = array( 'hi' => 'Bollywood Hindi', 'bn' => 'Bangla', 'en' => 'English (Hollywood)', 'ta' => 'Tamil', 'te' => 'Telugu', 'ml' => 'Malayalam', 'kn' => 'Kannada', 'ko' => 'Korean', 'ja' => 'Japanese & Chinese', 'zh' => 'Japanese & Chinese', 'cn' => 'Japanese & Chinese', 'tr' => 'Turkish', 'es' => 'Spanish', 'ur' => 'Pakistani Movies' );
	$drop = array();
	if ( isset( $map[ $ol ] ) ) {
		$add[] = $map[ $ol ];
		foreach ( array_unique( array_values( $map ) ) as $cn ) { if ( $cn !== $map[ $ol ] ) { $drop[] = $cn; } } // wrong language categories from an earlier rule
	}

	if ( $tv ) {
		$add[] = 'Tv & Web Series';
		if ( array_intersect( $genres, array( 'Reality', 'Talk', 'News', 'Soap' ) ) ) { $add[] = 'TV Show'; }
	}

	$title = $post->post_title . ' ' . (string) get_post_meta( $post_id, '_imwbd_original', true );
	if ( preg_match( '/\b(marvel|avengers|spider-?man|batman|superman|x-men|iron man|captain america|thor|guardians of the galaxy|deadpool|wolverine|justice league|aquaman|wonder woman|black panther|shazam|fantastic four|venom|suicide squad|the flash|doctor strange|ant-man|hawkeye|loki|wandavision|moon knight|she-hulk|hulk|eternals|daredevil|the boys|joker|harley quinn|green lantern|teen titans|peacemaker|supergirl|watchmen|superhero)\b/i', $title ) ) { $add[] = 'DC, Marvel or Superhero Movies & TV Series'; }

	// Quality label ("Dual Audio ORG", "Hindi Dubbed"...) and title words decide these too, not only the links.
	// The title ending written by the importer ("Dual Audio [Hindi ORG & ENG] ...") is only a template, not proof of the audio.
	// So the language comes from the links table, a hand-typed quality label, or a title that no longer carries the template words.
	$tl = $post->post_title;
	if ( function_exists( 'imwbd_title_suffix' ) && preg_match( '/^(?:dual audio(?:\s*[\[(][^\])]*[\])])?|hindi dubbed|hindi|bangla|bengali|english|tamil|telugu)(?=\s|$)/i', imwbd_title_suffix( $post->post_type ), $tm ) ) { $tl = str_ireplace( $tm[0], ' ', $tl ); }
	$ll  = function_exists( 'imwbd_links_lang_label' ) ? imwbd_links_lang_label( get_post_meta( $post_id, '_imwbd_links', true ) ) : '';
	$hay = $tl . ' ' . (string) get_post_meta( $post_id, '_imwbd_quality', true ) . ' ' . $ll;
	$dual = preg_match( '/dual\s*audio/i', $hay ) || preg_match( '/hindi[^a-z]{1,8}(?:org\s*)?(?:&|and|\+|-|,|\/)\s*(?:eng|english)/i', $hay );
	if ( $dual ) { $add[] = 'Dual Audio'; }
	// Hindi Dubbed: the title says so, or Hindi is an audio language of a movie whose original language is known and is not Hindi.
	// Unknown original language never counts as dubbed. A Hindi original (Bigg Boss, Bollywood) stays out even with Dual Audio.
	$has_hi = (bool) preg_match( '/\bhindi\b/i', $hay );
	$dub = preg_match( '/hindi\s*dub(?:bed)?|dubbed\s*in\s*hindi/i', $hay ) || ( $has_hi && $ol !== '' && $ol !== 'hi' );
	if ( ! $dub && $ol !== '' && $ol !== 'hi' && function_exists( 'imwbd_links_lang_label' ) && imwbd_links_lang_label( get_post_meta( $post_id, '_imwbd_links', true ) ) === 'Hindi' ) { $dub = true; }
	if ( $dub ) { $add[] = 'Hindi Dubbed'; }
	if ( preg_match( '/\b(hevc|x\.?265|h\.?265)\b/i', $hay ) ) { $add[] = 'HEVC Collection'; }

	$rating = (float) get_post_meta( $post_id, '_imwbd_rating', true );
	if ( ! $tv && $rating >= (float) apply_filters( 'imwbd_top250_min', 8.0 ) ) { $add[] = 'IMDb Top 250 Movies'; }

	if ( $add ) { wp_set_object_terms( $post_id, array_values( array_unique( $add ) ), 'collections', true ); }
	if ( function_exists( 'imwbd_links_cats' ) ) { imwbd_links_cats( $post_id ); } // Dual Audio / Hindi Dubbed from the links

	if ( $drop ) { wp_remove_object_terms( $post_id, $drop, 'collections' ); }
	if ( ! $dub ) { wp_remove_object_terms( $post_id, 'Hindi Dubbed', 'collections' ); }
	if ( ! $dual ) { wp_remove_object_terms( $post_id, 'Dual Audio', 'collections' ); } // fixes posts put there by an earlier rule
	$names = wp_get_post_terms( $post_id, 'collections', array( 'fields' => 'names' ) );
	$names = is_wp_error( $names ) ? array() : $names;
	if ( ! array_diff( $names, array( 'Others' ) ) ) {
		wp_set_object_terms( $post_id, array( 'Others' ), 'collections', true );
	} else {
		wp_remove_object_terms( $post_id, 'Others', 'collections' );
	}
}

/** Process a slice of all movies / series. Returns how many were handled. */
function imwbd_recat_batch( $offset, $n = 30 ) {
	if ( function_exists( 'set_time_limit' ) ) { @set_time_limit( 120 ); }
	$ids = get_posts( array( 'post_type' => array( 'movies', 'tvshows' ), 'post_status' => 'any', 'numberposts' => $n, 'offset' => (int) $offset, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'no_found_rows' => true ) );
	foreach ( $ids as $id ) { imwbd_recat_post( $id ); }
	return count( $ids );
}

/* New posts: only when they have no category yet (so a category you removed by hand stays removed). */
add_action( 'save_post', function ( $post_id ) {
	if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || wp_is_post_revision( $post_id ) ) { return; }
	if ( ! in_array( get_post_type( $post_id ), array( 'movies', 'tvshows' ), true ) ) { return; }
	$names = wp_get_post_terms( $post_id, 'collections', array( 'fields' => 'names' ) );
	if ( ! is_wp_error( $names ) && array_diff( $names, array( 'Others' ) ) ) { return; }
	imwbd_recat_post( $post_id );
}, 70 );

/* Existing posts: once per theme version, in the background (WP-Cron), 30 at a time. */
add_action( 'init', function () {
	$v = wp_get_theme()->get( 'Version' );
	if ( get_option( 'imwbd_recat_done' ) === $v || wp_next_scheduled( 'imwbd_recat_run' ) ) { return; }
	wp_schedule_single_event( time() + 10, 'imwbd_recat_run' );
}, 102 );
add_action( 'imwbd_recat_run', function () {
	$off = (int) get_option( 'imwbd_recat_off', 0 );
	$n   = imwbd_recat_batch( $off, 30 );
	if ( $n >= 30 ) { update_option( 'imwbd_recat_off', $off + $n, false ); wp_schedule_single_event( time() + 10, 'imwbd_recat_run' ); }
	else { update_option( 'imwbd_recat_done', wp_get_theme()->get( 'Version' ), false ); update_option( 'imwbd_recat_off', 0, false ); }
} );
