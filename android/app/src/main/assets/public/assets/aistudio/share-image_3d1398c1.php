<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Share image: Appearance > Customize > Site Identity > Share image.
 * It is used in the link preview (Facebook, WhatsApp, Telegram, X ...) of the home page, lists and pages.
 * Movie and series pages use their own backdrop or poster when "Use the poster..." is on.
 */

add_action( 'customize_register', function ( $wp_customize ) {
	$wp_customize->add_setting( 'imwbd_share_image', array( 'default' => 0, 'sanitize_callback' => 'absint' ) );
	$wp_customize->add_control( new WP_Customize_Media_Control( $wp_customize, 'imwbd_share_image', array(
		'label'       => __( 'Share image', 'imwbd' ),
		'description' => __( 'Shown when a link of your site is shared on Facebook, WhatsApp, Telegram, X and so on. Best size: 1200 x 630.', 'imwbd' ),
		'section'     => 'title_tagline',
		'mime_type'   => 'image',
		'priority'    => 70,
	) ) );
	$wp_customize->add_setting( 'imwbd_share_poster', array( 'default' => true, 'sanitize_callback' => function ( $v ) { return (bool) $v; } ) );
	$wp_customize->add_control( 'imwbd_share_poster', array(
		'type'     => 'checkbox',
		'section'  => 'title_tagline',
		'label'    => __( 'Use the movie or series image on its own page', 'imwbd' ),
		'priority' => 71,
	) );
} );

function imwbd_seo_plugin_active() {
	return defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' ) || defined( 'THE_SEO_FRAMEWORK_VERSION' ) || class_exists( 'RankMath' );
}

/** array( url, width, height ) of the image to share on this page. */
function imwbd_share_image() {
	if ( is_singular( array( 'movies', 'tvshows' ) ) && get_theme_mod( 'imwbd_share_poster', true ) ) {
		$id = get_queried_object_id();
		$bd = imwbd_meta( 'backdrop', $id );
		if ( is_numeric( $bd ) && $bd ) {
			$s = wp_get_attachment_image_src( (int) $bd, 'full' );
			if ( $s ) { return array( $s[0], (int) $s[1], (int) $s[2] ); }
		} elseif ( is_string( $bd ) && preg_match( '#^https?://#i', $bd ) ) {
			return array( esc_url_raw( $bd ), 0, 0 );
		}
		if ( has_post_thumbnail( $id ) ) {
			$s = wp_get_attachment_image_src( get_post_thumbnail_id( $id ), 'large' );
			if ( $s ) { return array( $s[0], (int) $s[1], (int) $s[2] ); }
		}
	}
	$aid = (int) get_theme_mod( 'imwbd_share_image', 0 );
	if ( $aid ) {
		$s = wp_get_attachment_image_src( $aid, 'full' );
		if ( $s ) { return array( $s[0], (int) $s[1], (int) $s[2] ); }
	}
	return array( get_template_directory_uri() . '/assets/share-default.jpg', 1200, 630 ); // theme default until you set your own
}

add_action( 'wp_head', function () {
	if ( is_admin() || is_feed() || is_robots() || imwbd_seo_plugin_active() ) { return; }
	$img   = imwbd_share_image();
	$title = wp_get_document_title();
	$url   = '';
	$desc  = '';
	$type  = 'website';
	if ( is_front_page() || is_home() ) {
		$url   = home_url( '/' );
		$title = get_bloginfo( 'name' ); // home page: always the Site Title, never a post title
	} elseif ( is_singular() ) {
		$pid  = get_queried_object_id();
		$url  = get_permalink( $pid );
		$type = 'article';
		$desc = has_excerpt( $pid ) ? get_the_excerpt( $pid ) : wp_trim_words( wp_strip_all_tags( strip_shortcodes( (string) get_post_field( 'post_content', $pid ) ) ), 30, '...' );
	}
	if ( $desc === '' ) { $desc = get_bloginfo( 'description' ); }
	echo '<meta property="og:type" content="' . esc_attr( $type ) . '">' . "\n";
	echo '<meta property="og:site_name" content="' . esc_attr( get_bloginfo( 'name' ) ) . '">' . "\n";
	echo '<meta property="og:title" content="' . esc_attr( $title ) . '">' . "\n";
	if ( $desc !== '' ) { echo '<meta property="og:description" content="' . esc_attr( $desc ) . '">' . "\n"; }
	if ( $url !== '' ) { echo '<meta property="og:url" content="' . esc_url( $url ) . '">' . "\n"; }
	echo '<meta property="og:image" content="' . esc_url( $img[0] ) . '">' . "\n";
	if ( $img[1] && $img[2] ) {
		echo '<meta property="og:image:width" content="' . (int) $img[1] . '">' . "\n";
		echo '<meta property="og:image:height" content="' . (int) $img[2] . '">' . "\n";
	}
	echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
	echo '<meta name="twitter:title" content="' . esc_attr( $title ) . '">' . "\n";
	if ( $desc !== '' ) { echo '<meta name="twitter:description" content="' . esc_attr( $desc ) . '">' . "\n"; }
	echo '<meta name="twitter:image" content="' . esc_url( $img[0] ) . '">' . "\n";
}, 6 );
