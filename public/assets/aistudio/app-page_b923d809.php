<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * App download page: /app/ with the APK download button, app info, install steps for Android / TV / Windows / iPhone,
 * real visitor ratings and reviews (moderated), FAQ and official links.
 * Settings: IMWBD > Options > "App download page" (and Control Center > Settings).
 * If no APK link is set, the APK bundled in assets/app/IMWBD.apk is used.
 */
function imwbd_app_on() { return imwbd_opt( 'app_on', '1' ) === '1'; }
function imwbd_app_bundled() { return get_template_directory() . '/assets/app/IMWBD.apk'; }
function imwbd_app_use_bundled() { return trim( (string) imwbd_opt( 'app_apk', '' ) ) === '' && file_exists( imwbd_app_bundled() ); }
function imwbd_app_apk() {
	$u = esc_url_raw( trim( (string) imwbd_opt( 'app_apk', '' ) ) );
	if ( $u === '' && imwbd_app_use_bundled() ) { return get_template_directory_uri() . '/assets/app/IMWBD.apk'; }
	return $u;
}
function imwbd_app_size() {
	$s = trim( (string) imwbd_opt( 'app_size', '' ) );
	if ( $s === '' && imwbd_app_use_bundled() ) { $s = size_format( (int) filesize( imwbd_app_bundled() ), 1 ); }
	return (string) $s;
}
function imwbd_app_menu_show() { return imwbd_app_on() && imwbd_opt( 'app_menu', '1' ) === '1' && imwbd_app_apk() !== ''; }
function imwbd_app_footer_show() { return imwbd_app_on() && imwbd_opt( 'app_footer', '1' ) === '1' && imwbd_app_apk() !== ''; }
function imwbd_is_app_page() { return (bool) get_query_var( 'imwbd_app' ); }
function imwbd_app_url() { return get_option( 'permalink_structure' ) ? home_url( '/app/' ) : home_url( '/?imwbd_app=1' ); }
function imwbd_app_dl_url() { return add_query_arg( 'imwbd_app_dl', '1', home_url( '/' ) ); }
function imwbd_app_title() { return trim( (string) imwbd_opt( 'app_title', '' ) ) !== '' ? trim( (string) imwbd_opt( 'app_title', '' ) ) : imwbd_pwa_name(); }
/** Readable text colour (dark or white) for buttons filled with the accent colour. */
function imwbd_app_on_accent() {
	$c = ltrim( (string) imwbd_opt( 'accent', '#d01c1c' ), '#' );
	if ( strlen( $c ) === 3 ) { $c = $c[0] . $c[0] . $c[1] . $c[1] . $c[2] . $c[2]; }
	if ( strlen( $c ) !== 6 || ! ctype_xdigit( $c ) ) { return '#ffffff'; }
	$l = 0;
	foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $w ) {
		$v = hexdec( substr( $c, $i * 2, 2 ) ) / 255;
		$l += $w * ( $v <= 0.03928 ? $v / 12.92 : pow( ( $v + 0.055 ) / 1.055, 2.4 ) );
	}
	return ( ( $l + 0.05 ) / 0.057 ) > ( 1.05 / ( $l + 0.05 ) ) ? '#04171a' : '#ffffff';
}

add_filter( 'query_vars', function ( $v ) { $v[] = 'imwbd_app'; $v[] = 'imwbd_app_dl'; return $v; } );

add_action( 'init', function () {
	add_rewrite_rule( '^app/?$', 'index.php?imwbd_app=1', 'top' );
	register_post_type( 'imwbd_review', array(
		'labels' => array( 'name' => __( 'App reviews', 'imwbd' ), 'singular_name' => __( 'App review', 'imwbd' ), 'menu_name' => __( 'App reviews', 'imwbd' ) ),
		'public' => false, 'show_ui' => true, 'show_in_menu' => 'imwbd-options', 'supports' => array( 'title', 'editor' ), 'map_meta_cap' => true,
	) );
} );

/* APK files in the Media Library (admins only). */
add_filter( 'upload_mimes', function ( $m ) { if ( current_user_can( 'manage_options' ) ) { $m['apk'] = 'application/vnd.android.package-archive'; } return $m; } );
add_filter( 'wp_check_filetype_and_ext', function ( $d, $file, $filename, $mimes ) {
	if ( current_user_can( 'manage_options' ) && preg_match( '~\.apk$~i', (string) $filename ) ) {
		return array( 'ext' => 'apk', 'type' => 'application/vnd.android.package-archive', 'proper_filename' => $d['proper_filename'] );
	}
	return $d;
}, 10, 4 );

/* This is not a 404 even if the site has no posts of the default type. */
add_filter( 'pre_handle_404', function ( $pre, $q ) { if ( $q->get( 'imwbd_app' ) ) { status_header( 200 ); return true; } return $pre; }, 10, 2 );

/* Counted download link: /?imwbd_app_dl=1 adds one to the counter and sends the APK. */
add_action( 'template_redirect', function () {
	if ( ! get_query_var( 'imwbd_app_dl' ) ) { return; }
	$apk = imwbd_app_apk();
	nocache_headers();
	if ( $apk === '' ) { wp_safe_redirect( imwbd_app_url() ); exit; }
	$head = isset( $_SERVER['REQUEST_METHOD'] ) && $_SERVER['REQUEST_METHOD'] === 'HEAD';
	if ( ! $head ) { update_option( 'imwbd_app_dl_count', (int) get_option( 'imwbd_app_dl_count', 0 ) + 1, false ); }
	if ( imwbd_app_use_bundled() ) {
		$f = imwbd_app_bundled();
		while ( ob_get_level() ) { ob_end_clean(); }
		header( 'Content-Type: application/vnd.android.package-archive' );
		header( 'Content-Disposition: attachment; filename="IMWBD.apk"' );
		header( 'Content-Length: ' . filesize( $f ) );
		header( 'X-Content-Type-Options: nosniff' );
		if ( ! $head ) { readfile( $f ); }
		exit;
	}
	wp_redirect( $apk, 302 ); // phpcs:ignore WordPress.Security.SafeRedirect
	exit;
}, 2 );

add_filter( 'template_include', function ( $tpl ) {
	if ( imwbd_is_app_page() && imwbd_app_on() ) { $f = get_template_directory() . '/app-download.php'; if ( file_exists( $f ) ) { return $f; } }
	return $tpl;
}, 99 );

add_action( 'pre_get_posts', function ( $q ) {
	if ( ! is_admin() && $q->is_main_query() && $q->get( 'imwbd_app' ) ) {
		$q->is_home = false; $q->is_404 = false; $q->set( 'posts_per_page', 1 ); $q->set( 'post_type', array( 'movies' ) ); $q->set( 'no_found_rows', true );
	}
}, 6 );

add_filter( 'document_title_parts', function ( $p ) { if ( imwbd_is_app_page() ) { $p['title'] = sprintf( __( '%s App Download', 'imwbd' ), imwbd_app_title() ); } return $p; } );
add_filter( 'body_class', function ( $c ) { if ( imwbd_is_app_page() ) { $c[] = 'app-page'; } return $c; } );

add_action( 'wp_enqueue_scripts', function () {
	if ( ! imwbd_is_app_page() ) { return; }
	wp_enqueue_style( 'imwbd-app', get_template_directory_uri() . '/assets/app.css', array( 'imwbd' ), IMWBD_VER );
	wp_enqueue_script( 'imwbd-app', get_template_directory_uri() . '/assets/app.js', array(), IMWBD_VER, true );
	wp_localize_script( 'imwbd-app', 'imwbdApp', array(
		'ajax' => admin_url( 'admin-ajax.php' ),
		't'    => array( 'pickStar' => __( 'Please choose a star rating.', 'imwbd' ), 'name' => __( 'Please write your name.', 'imwbd' ), 'sending' => __( 'Sending...', 'imwbd' ), 'fail' => __( 'Something went wrong. Please try again.', 'imwbd' ) ),
	) );
} );

/* ---------- ratings & reviews ---------- */
function imwbd_app_stats() {
	$s = get_transient( 'imwbd_app_stats' );
	if ( is_array( $s ) ) { return $s; }
	$dist = array( 1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0 ); $sum = 0; $n = 0;
	$ids = get_posts( array( 'post_type' => 'imwbd_review', 'post_status' => 'publish', 'numberposts' => 1000, 'fields' => 'ids', 'no_found_rows' => true ) );
	foreach ( $ids as $id ) { $r = (int) get_post_meta( $id, '_imwbd_rating', true ); if ( $r >= 1 && $r <= 5 ) { $dist[ $r ]++; $sum += $r; $n++; } }
	$s = array( 'count' => $n, 'avg' => $n ? round( $sum / $n, 1 ) : 0, 'dist' => $dist );
	set_transient( 'imwbd_app_stats', $s, 600 );
	return $s;
}
add_action( 'transition_post_status', function ( $new, $old, $post ) { if ( $post->post_type === 'imwbd_review' ) { delete_transient( 'imwbd_app_stats' ); } }, 10, 3 );
add_action( 'deleted_post', function () { delete_transient( 'imwbd_app_stats' ); } );

function imwbd_app_reviews( $limit = 30 ) {
	$out = array();
	foreach ( get_posts( array( 'post_type' => 'imwbd_review', 'post_status' => 'publish', 'numberposts' => $limit, 'orderby' => 'date', 'order' => 'DESC' ) ) as $p ) {
		$out[] = array( 'name' => $p->post_title, 'text' => $p->post_content, 'rating' => (int) get_post_meta( $p->ID, '_imwbd_rating', true ), 'ts' => (int) get_post_time( 'U', true, $p ), 'date' => get_the_date( 'j M Y', $p ) );
	}
	return $out;
}

function imwbd_app_review_ajax() {
	if ( ! empty( $_POST['website'] ) ) { wp_send_json_success( array( 'msg' => __( 'Thank you!', 'imwbd' ) ) ); } // honeypot: pretend success
	$rating = isset( $_POST['rating'] ) ? (int) $_POST['rating'] : 0;
	$name   = isset( $_POST['name'] ) ? mb_substr( sanitize_text_field( wp_unslash( $_POST['name'] ) ), 0, 40 ) : '';
	$text   = isset( $_POST['review'] ) ? mb_substr( sanitize_textarea_field( wp_unslash( $_POST['review'] ) ), 0, 600 ) : '';
	if ( $rating < 1 || $rating > 5 ) { wp_send_json_error( array( 'msg' => __( 'Please choose a star rating.', 'imwbd' ) ) ); }
	if ( $name === '' ) { wp_send_json_error( array( 'msg' => __( 'Please write your name.', 'imwbd' ) ) ); }
	$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? (string) $_SERVER['REMOTE_ADDR'] : '';
	$key = 'imwbd_rv_' . md5( $ip );
	if ( get_transient( $key ) ) { wp_send_json_error( array( 'msg' => __( 'You already sent a rating a moment ago. Please try again later.', 'imwbd' ) ) ); }
	$auto = imwbd_opt( 'app_review_auto', '0' ) === '1';
	$id   = wp_insert_post( array( 'post_type' => 'imwbd_review', 'post_status' => $auto ? 'publish' : 'pending', 'post_title' => $name, 'post_content' => $text ), true );
	if ( is_wp_error( $id ) ) { wp_send_json_error( array( 'msg' => __( 'Something went wrong. Please try again.', 'imwbd' ) ) ); }
	update_post_meta( $id, '_imwbd_rating', $rating );
	set_transient( $key, 1, 10 * MINUTE_IN_SECONDS );
	wp_send_json_success( array( 'msg' => $auto ? __( 'Thank you! Your rating is added.', 'imwbd' ) : __( 'Thank you! Your rating will appear after review.', 'imwbd' ) ) );
}
add_action( 'wp_ajax_nopriv_imwbd_app_review', 'imwbd_app_review_ajax' );
add_action( 'wp_ajax_imwbd_app_review', 'imwbd_app_review_ajax' );
