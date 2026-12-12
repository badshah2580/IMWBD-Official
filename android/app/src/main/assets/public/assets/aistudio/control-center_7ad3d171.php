<?php
/**
 * IMWBD Control Center - manage movies, series, imports and settings from the site itself.
 * Open: yoursite.com/control-center/ (or ?imwbd_cc=1). Logged-in users who can edit posts only.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

/* ---------- URL + routing ---------- */
function imwbd_cc_url( $hash = '' ) {
	$u = get_option( 'permalink_structure' ) ? home_url( '/control-center/' ) : add_query_arg( 'imwbd_cc', '1', home_url( '/' ) );
	return $hash ? $u . '#' . $hash : $u;
}
add_action( 'init', function () {
	add_rewrite_rule( '^control-center/?$', 'index.php?imwbd_cc=1', 'top' );
	if ( get_option( 'imwbd_cc_rw' ) !== '1' ) { flush_rewrite_rules( false ); update_option( 'imwbd_cc_rw', '1' ); }
}, 20 );
add_filter( 'query_vars', function ( $v ) { $v[] = 'imwbd_cc'; return $v; } );

add_action( 'template_redirect', function () {
	if ( ! get_query_var( 'imwbd_cc' ) && empty( $_GET['imwbd_cc'] ) ) { return; }
	if ( ! is_user_logged_in() ) { auth_redirect(); }
	if ( ! current_user_can( 'edit_posts' ) ) { wp_die( esc_html__( 'You are not allowed to open the Control Center.', 'imwbd' ), 403 ); }
	nocache_headers();
	status_header( 200 );
	$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
	$cfg = array(
		'ajax'    => admin_url( 'admin-ajax.php' ),
		'nonce'   => wp_create_nonce( 'imwbd_cc' ),
		'home'    => home_url( '/' ),
		'admin'   => admin_url(),
		'site'    => get_bloginfo( 'name' ),
		'user'    => wp_get_current_user()->display_name,
		'canOpts' => current_user_can( 'manage_options' ),
		'canPub'  => current_user_can( 'publish_posts' ),
		'canUp'   => current_user_can( 'upload_files' ),
		'hasKey'  => trim( (string) imwbd_opt( 'tmdb_key' ) ) !== '',
	);
	$base = get_template_directory_uri() . '/assets/';
	?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title><?php echo esc_html__( 'Control Center', 'imwbd' ) . ' - ' . esc_html( get_bloginfo( 'name' ) ); ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700&display=swap">
<link rel="stylesheet" href="<?php echo esc_url( $base . 'cc.css?v=' . IMWBD_VER ); ?>">
<style>:root{--a:<?php echo esc_html( $accent ? $accent : '#d01c1c' ); ?>}</style>
</head>
<body>
<div id="cc"></div>
<script>window.CC=<?php echo wp_json_encode( $cfg ); ?>;</script>
<script src="<?php echo esc_url( $base . 'cc.js?v=' . IMWBD_VER ); ?>"></script>
</body>
</html><?php
	exit;
} );

/* ---------- entry points on the live site ---------- */
add_action( 'admin_bar_menu', function ( $bar ) {
	if ( ! current_user_can( 'edit_posts' ) ) { return; }
	$bar->add_node( array( 'id' => 'imwbd-cc', 'title' => __( 'Control Center', 'imwbd' ), 'href' => imwbd_cc_url() ) );
	if ( ! is_admin() && is_singular( array( 'movies', 'tvshows' ) ) ) {
		$bar->add_node( array( 'id' => 'imwbd-cc-edit', 'parent' => 'imwbd-cc', 'title' => __( 'Edit this in Control Center', 'imwbd' ), 'href' => imwbd_cc_url( 'edit/' . get_queried_object_id() ) ) );
	}
}, 80 );
add_action( 'wp_footer', function () {
	if ( ! current_user_can( 'edit_posts' ) ) { return; }
	$href = is_singular( array( 'movies', 'tvshows' ) ) ? imwbd_cc_url( 'edit/' . get_queried_object_id() ) : imwbd_cc_url();
	$lbl  = is_singular( array( 'movies', 'tvshows' ) ) ? __( 'Edit', 'imwbd' ) : __( 'Control Center', 'imwbd' );
	echo '<a class="cc-fab" href="' . esc_url( $href ) . '" title="' . esc_attr__( 'Control Center', 'imwbd' ) . '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>' . esc_html( $lbl ) . '</span></a>';
	echo '<style>.cc-fab{position:fixed;left:16px;bottom:96px;z-index:80;display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:30px;background:var(--red);color:#fff;font-weight:600;font-size:13px;box-shadow:0 10px 26px rgba(0,0,0,.45)}.cc-fab:hover{filter:brightness(1.12)}@media(max-width:720px){.cc-fab span{display:none}.cc-fab{padding:11px}}</style>';
} );
add_action( 'admin_menu', function () {
	add_submenu_page( 'imwbd-options', __( 'Control Center', 'imwbd' ), __( 'Control Center', 'imwbd' ), 'edit_posts', 'imwbd-cc-go', function () {
		echo '<script>location.href=' . wp_json_encode( imwbd_cc_url() ) . ';</script>';
	} );
}, 30 );

/* ---------- helpers ---------- */
function imwbd_cc_text_keys() { return array( 'quality', 'rating', 'year', 'runtime', 'director', 'language', 'original', 'cast', 'tmdb_id', 'imdb_id' ); }

function imwbd_cc_item( $p ) {
	return array(
		'id'       => $p->ID,
		'title'    => html_entity_decode( get_the_title( $p ), ENT_QUOTES, 'UTF-8' ),
		'type'     => $p->post_type,
		'status'   => $p->post_status,
		'thumb'    => (string) get_the_post_thumbnail_url( $p, 'imwbd-thumb' ),
		'year'     => (string) get_post_meta( $p->ID, '_imwbd_year', true ),
		'rating'   => (string) get_post_meta( $p->ID, '_imwbd_rating', true ),
		'slider'   => get_post_meta( $p->ID, '_imwbd_slider', true ) === '1',
		'featured' => get_post_meta( $p->ID, '_imwbd_featured', true ) === '1',
		'date'     => get_the_date( 'd M Y', $p ),
		'link'     => get_permalink( $p ),
		'links'    => count( array_filter( (array) get_post_meta( $p->ID, '_imwbd_links', true ), 'is_array' ) ),
	);
}

function imwbd_cc_rows( $rows, $cols ) {
	$out = array();
	foreach ( (array) $rows as $r ) {
		if ( ! is_array( $r ) ) { continue; }
		$row = array(); $any = false;
		foreach ( $cols as $f => $l ) {
			$v = isset( $r[ $f ] ) && is_scalar( $r[ $f ] ) ? (string) $r[ $f ] : '';
			$v = $f === 'url' ? esc_url_raw( $v ) : sanitize_text_field( $v );
			if ( $v !== '' ) { $any = true; }
			$row[ $f ] = $v;
		}
		if ( $any ) { $out[] = $row; }
	}
	return $out;
}

function imwbd_cc_settings_values() {
	$keys = array( 'accent' => '#d01c1c', 'slider_count' => 6, 'featured_count' => 10, 'show_az' => '1', 'show_sidebar' => '1', 'page_bg' => '1', 'motion' => '1', 'fonts' => '1', 'footer_email' => '', 'footer_notice' => '', 'tmdb_key' => '', 'omdb_key' => '', 'tmdb_lang' => 'en-US', 'import_year' => '1', 'shots_count' => 4, 'fj_source' => 'https://fojik.com/', 'fj_source_more' => '', 'fj_search' => '', 'fj_auto' => '1', 'sh_on' => '0', 'sh_api' => '', 'sh_key' => '', 'anime_menu' => '1', 'app_on' => '1', 'app_menu' => '1', 'app_footer' => '1', 'app_apk' => '', 'app_title' => '', 'app_dev' => '', 'app_ver' => '1.0.0', 'app_size' => '', 'app_android' => '7.0+', 'app_updated' => '', 'app_desc' => '', 'app_telegram' => '', 'app_facebook' => '', 'app_review_auto' => '0', 'pwa_on' => '1', 'pwa_banner' => '1', 'pwa_name' => '', 'pwa_short' => '', 'anime_split' => '1', 'anime_home' => '1', 'anime_home_count' => 10, 'anime_title' => 'Anime', 'movies_title' => 'Latest Movies', 'movies_home' => '1', 'movies_home_count' => 10, 'series_title' => 'TV & Web Series', 'series_home' => '1', 'series_home_count' => 10, 'movies_home_count_d' => 10, 'series_home_count_d' => 10, 'anime_home_count_d' => 10 );
	$out = array();
	foreach ( $keys as $k => $def ) { $out[ $k ] = imwbd_opt( $k, $def ); }
	foreach ( array( 'movies', 'series', 'anime' ) as $pf ) { $rc = imwbd_row_counts( $pf ); $out[ $pf . '_home_count_d' ] = $rc[1]; }
	$out['suffix_movie'] = imwbd_title_suffix( 'movies' );
	$out['suffix_tv']    = imwbd_title_suffix( 'tvshows' );
	return $out;
}

/* ---------- AJAX API ---------- */
add_action( 'wp_ajax_imwbd_cc', function () {
	check_ajax_referer( 'imwbd_cc', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) ) { wp_send_json_error( array( 'msg' => 'Not allowed' ), 403 ); }
	$op = isset( $_POST['op'] ) ? sanitize_key( $_POST['op'] ) : '';
	$in = isset( $_POST['data'] ) ? json_decode( wp_unslash( $_POST['data'] ), true ) : array();
	$in = is_array( $in ) ? $in : array();
	$types = array( 'movies', 'tvshows' );
	$type  = ( isset( $in['type'] ) && in_array( $in['type'], $types, true ) ) ? $in['type'] : 'movies';
	$id    = isset( $in['id'] ) ? absint( $in['id'] ) : 0;
	$fail  = function ( $m ) { wp_send_json_error( array( 'msg' => $m ) ); };

	if ( $id && ! in_array( $op, array( 'list', 'stats', 'tmdb_search', 'import', 'settings_get', 'settings_save', 'upload', 'terms' ), true ) ) {
		$p = get_post( $id );
		if ( ! $p || ! in_array( $p->post_type, $types, true ) ) { $fail( __( 'Item not found.', 'imwbd' ) ); }
		if ( ! current_user_can( 'edit_post', $id ) ) { $fail( 'Not allowed' ); }
	}

	if ( ! $id && in_array( $op, array( 'get', 'status', 'flag', 'trash', 'fetch', 'fetch_links', 'fetch_links_step' ), true ) ) { $fail( 'Missing id' ); }
	switch ( $op ) {
		case 'stats':
			$c = array();
			foreach ( $types as $t ) { $w = wp_count_posts( $t ); $c[ $t ] = array( 'publish' => (int) $w->publish, 'draft' => (int) $w->draft ); }
			$an = array();
			foreach ( array( 'publish', 'draft' ) as $ast ) { $aq = new WP_Query( array( 'post_type' => $types, 'post_status' => $ast, 'posts_per_page' => 1, 'fields' => 'ids', 'tax_query' => imwbd_anime_tax_query() ) ); $an[ $ast ] = (int) $aq->found_posts; }
			$c['anime'] = $an;
			$recent = get_posts( array( 'post_type' => $types, 'post_status' => array( 'publish', 'draft', 'pending', 'future', 'private' ), 'numberposts' => 8 ) );
			$nolinks = 0;
			foreach ( get_posts( array( 'post_type' => $types, 'post_status' => 'publish', 'numberposts' => 300, 'fields' => 'ids' ) ) as $pid ) {
				if ( ! array_filter( (array) get_post_meta( $pid, '_imwbd_links', true ), 'is_array' ) ) { $nolinks++; }
			}
			wp_send_json_success( array( 'counts' => $c, 'recent' => array_map( 'imwbd_cc_item', $recent ), 'nolinks' => $nolinks, 'hasKey' => trim( (string) imwbd_opt( 'tmdb_key' ) ) !== '' ) );

		case 'list':
			$st = isset( $in['status'] ) && in_array( $in['status'], array( 'publish', 'draft' ), true ) ? $in['status'] : array( 'publish', 'draft', 'pending', 'future', 'private' );
			$args = array( 'post_type' => $type, 'post_status' => $st, 'posts_per_page' => 20, 'paged' => max( 1, isset( $in['page'] ) ? absint( $in['page'] ) : 1 ) );
			if ( ! empty( $in['s'] ) ) { $args['s'] = sanitize_text_field( $in['s'] ); }
			if ( ! empty( $in['flag'] ) && in_array( $in['flag'], array( 'slider', 'featured' ), true ) ) { $args['meta_key'] = '_imwbd_' . $in['flag']; $args['meta_value'] = '1'; }
			if ( isset( $in['type'] ) && $in['type'] === 'anime' ) {
				$sub = isset( $in['sub'] ) ? $in['sub'] : '';
				$args['post_type'] = $sub === 'series' ? 'tvshows' : ( $sub === 'movies' ? 'movies' : array( 'movies', 'tvshows' ) );
				$args['tax_query'] = imwbd_anime_tax_query();
			}
			$q = new WP_Query( $args );
			wp_send_json_success( array( 'items' => array_map( 'imwbd_cc_item', $q->posts ), 'pages' => (int) $q->max_num_pages, 'total' => (int) $q->found_posts ) );

		case 'terms':
			$t = array();
			foreach ( array( 'genres', 'collections' ) as $tax ) { $t[ $tax ] = get_terms( array( 'taxonomy' => $tax, 'hide_empty' => false, 'fields' => 'names', 'number' => 300 ) ); if ( is_wp_error( $t[ $tax ] ) ) { $t[ $tax ] = array(); } }
			wp_send_json_success( $t );

		case 'get':
			if ( ! $id ) { $fail( 'Missing id' ); }
			$p = get_post( $id );
			$meta = array();
			foreach ( array_merge( imwbd_cc_text_keys(), array( 'trailer', 'backdrop', 'shots' ) ) as $k ) { $meta[ $k ] = (string) get_post_meta( $id, '_imwbd_' . $k, true ); }
			wp_send_json_success( array(
				'id' => $id, 'type' => $p->post_type, 'status' => $p->post_status, 'link' => get_permalink( $id ),
				'title' => $p->post_title, 'content' => $p->post_content,
				'thumb' => (string) get_the_post_thumbnail_url( $id, 'imwbd-poster' ), 'thumb_id' => (int) get_post_thumbnail_id( $id ),
				'meta' => $meta,
				'slider' => get_post_meta( $id, '_imwbd_slider', true ) === '1', 'featured' => get_post_meta( $id, '_imwbd_featured', true ) === '1',
				'servers' => array_values( array_filter( (array) get_post_meta( $id, '_imwbd_servers', true ), 'is_array' ) ),
				'links'   => array_values( array_filter( (array) get_post_meta( $id, '_imwbd_links', true ), 'is_array' ) ),
				'people'  => array_values( array_filter( (array) get_post_meta( $id, '_imwbd_people', true ), 'is_array' ) ),
				'genres'  => wp_get_post_terms( $id, 'genres', array( 'fields' => 'names' ) ),
				'cats'    => wp_get_post_terms( $id, 'collections', array( 'fields' => 'names' ) ),
			) );

		case 'save':
			if ( ! $id && ! current_user_can( 'edit_posts' ) ) { $fail( 'Not allowed' ); }
			$status = isset( $in['status'] ) && in_array( $in['status'], array( 'publish', 'draft' ), true ) ? $in['status'] : 'draft';
			if ( $status === 'publish' && ! current_user_can( 'publish_posts' ) ) { $status = 'draft'; }
			$title = isset( $in['title'] ) ? sanitize_text_field( $in['title'] ) : '';
			if ( $title === '' ) { $fail( __( 'Title is required.', 'imwbd' ) ); }
			$arr = array( 'post_title' => $title, 'post_content' => isset( $in['content'] ) ? wp_kses_post( $in['content'] ) : '', 'post_status' => $status );
			if ( $id ) { $arr['ID'] = $id; $r = wp_update_post( $arr, true ); }
			else { $arr['post_type'] = $type; $r = wp_insert_post( $arr, true ); }
			if ( is_wp_error( $r ) ) { $fail( $r->get_error_message() ); }
			$id = (int) $r;
			$m = isset( $in['meta'] ) && is_array( $in['meta'] ) ? $in['meta'] : array();
			foreach ( imwbd_cc_text_keys() as $k ) { if ( isset( $m[ $k ] ) ) { update_post_meta( $id, '_imwbd_' . $k, sanitize_text_field( (string) $m[ $k ] ) ); } }
			foreach ( array( 'trailer', 'backdrop' ) as $k ) { if ( isset( $m[ $k ] ) ) { update_post_meta( $id, '_imwbd_' . $k, esc_url_raw( (string) $m[ $k ] ) ); } }
			if ( isset( $m['shots'] ) ) {
				$shots = array();
				foreach ( preg_split( '/\r\n|\r|\n/', (string) $m['shots'] ) as $line ) { $u = esc_url_raw( trim( $line ) ); if ( $u ) { $shots[] = $u; } }
				update_post_meta( $id, '_imwbd_shots', implode( "\n", $shots ) );
			}
			update_post_meta( $id, '_imwbd_slider', ! empty( $in['slider'] ) ? '1' : '' );
			update_post_meta( $id, '_imwbd_featured', ! empty( $in['featured'] ) ? '1' : '' );
			update_post_meta( $id, '_imwbd_servers', imwbd_cc_rows( isset( $in['servers'] ) ? $in['servers'] : array(), imwbd_servers_cols() ) );
			update_post_meta( $id, '_imwbd_links', imwbd_cc_rows( isset( $in['links'] ) ? $in['links'] : array(), imwbd_links_cols() ) );
			imwbd_retitle_from_links( $id );
			update_post_meta( $id, '_imwbd_people', imwbd_cc_rows( isset( $in['people'] ) ? $in['people'] : array(), imwbd_people_cols() ) );
			foreach ( array( 'genres' => 'genres', 'cats' => 'collections' ) as $f => $tax ) {
				if ( isset( $in[ $f ] ) && is_array( $in[ $f ] ) ) { wp_set_object_terms( $id, array_values( array_filter( array_map( 'sanitize_text_field', $in[ $f ] ) ) ), $tax ); }
			}
			if ( isset( $in['thumb_id'] ) ) {
				$tid = (int) $in['thumb_id'];
				if ( $tid > 0 && get_post_type( $tid ) === 'attachment' ) { set_post_thumbnail( $id, $tid ); }
				elseif ( $tid === -1 ) { delete_post_thumbnail( $id ); }
			}
			if ( ! empty( $in['poster_url'] ) && current_user_can( 'upload_files' ) ) {
				require_once ABSPATH . 'wp-admin/includes/media.php';
				require_once ABSPATH . 'wp-admin/includes/file.php';
				require_once ABSPATH . 'wp-admin/includes/image.php';
				$att = media_sideload_image( esc_url_raw( $in['poster_url'] ), $id, $title, 'id' );
				if ( is_wp_error( $att ) ) { wp_send_json_success( array( 'id' => $id, 'warn' => $att->get_error_message() ) ); }
				set_post_thumbnail( $id, $att );
			}
			wp_send_json_success( array( 'id' => $id, 'link' => get_permalink( $id ) ) );

		case 'status':
			$s = isset( $in['status'] ) && in_array( $in['status'], array( 'publish', 'draft' ), true ) ? $in['status'] : 'draft';
			if ( $s === 'publish' && ! current_user_can( 'publish_posts' ) ) { $fail( 'Not allowed' ); }
			$r = wp_update_post( array( 'ID' => $id, 'post_status' => $s ), true );
			if ( is_wp_error( $r ) ) { $fail( $r->get_error_message() ); }
			wp_send_json_success( imwbd_cc_item( get_post( $id ) ) );

		case 'flag':
			$k = isset( $in['key'] ) && in_array( $in['key'], array( 'slider', 'featured' ), true ) ? $in['key'] : '';
			if ( ! $k ) { $fail( 'Bad flag' ); }
			update_post_meta( $id, '_imwbd_' . $k, ! empty( $in['val'] ) ? '1' : '' );
			wp_send_json_success( imwbd_cc_item( get_post( $id ) ) );

		case 'trash':
			if ( ! current_user_can( 'delete_post', $id ) ) { $fail( 'Not allowed' ); }
			wp_trash_post( $id );
			wp_send_json_success( array( 'id' => $id ) );

		case 'upload':
			if ( ! current_user_can( 'upload_files' ) || empty( $_FILES['file'] ) ) { $fail( 'Not allowed' ); }
			require_once ABSPATH . 'wp-admin/includes/media.php';
			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/image.php';
			$att = media_handle_upload( 'file', 0 );
			if ( is_wp_error( $att ) ) { $fail( $att->get_error_message() ); }
			wp_send_json_success( array( 'id' => $att, 'url' => wp_get_attachment_image_url( $att, 'imwbd-poster' ) ) );

		case 'tmdb_search':
			$res = imwbd_tmdb_search( isset( $in['q'] ) ? sanitize_text_field( $in['q'] ) : '', $type );
			if ( is_wp_error( $res ) ) { $fail( $res->get_error_message() ); }
			$out = array();
			foreach ( array_slice( $res, 0, 20 ) as $r ) {
				$tid  = (int) $r['id'];
				$date = $type === 'tvshows' ? ( isset( $r['first_air_date'] ) ? $r['first_air_date'] : '' ) : ( isset( $r['release_date'] ) ? $r['release_date'] : '' );
				$out[] = array(
					'tmdb'   => $tid,
					'title'  => $type === 'tvshows' ? ( isset( $r['name'] ) ? $r['name'] : '' ) : ( isset( $r['title'] ) ? $r['title'] : '' ),
					'year'   => $date ? substr( $date, 0, 4 ) : '',
					'poster' => ! empty( $r['poster_path'] ) ? 'https://image.tmdb.org/t/p/w185' . $r['poster_path'] : '',
					'have'   => imwbd_find_imported( $tid, $type ),
				);
			}
			wp_send_json_success( $out );

		case 'sr_list':
			if ( ! current_user_can( 'publish_posts' ) ) { $fail( 'Not allowed' ); }
			@set_time_limit( 120 );
			$notes = array();
			$r = imwbd_sr_fetch( 3, $notes );
			if ( is_wp_error( $r ) ) { $fail( $r->get_error_message() ); }
			wp_send_json_success( array( 'items' => $r, 'notes' => $notes ) );

		case 'sr_import':
			if ( ! current_user_can( 'publish_posts' ) ) { $fail( 'Not allowed' ); }
			@set_time_limit( 300 );
			if ( ! empty( $in['anime'] ) ) { $GLOBALS['imwbd_force_anime'] = 1; }
			$r = imwbd_tmdb_import( isset( $in['ref'] ) ? sanitize_text_field( $in['ref'] ) : '', $type, 0, 'publish' );
			if ( is_wp_error( $r ) && $r->get_error_code() === 'imwbd_nf' ) {
				// Not on TMDB (new or regional title): keep it as a draft with the source title, links are fetched automatically.
				$d = imwbd_sr_draft( isset( $in['ref'] ) ? sanitize_text_field( $in['ref'] ) : '', $type, isset( $in['src'] ) ? sanitize_text_field( $in['src'] ) : '', isset( $in['url'] ) ? esc_url_raw( $in['url'] ) : '' );
				if ( is_wp_error( $d ) ) { wp_send_json_success( array( 'state' => $d->get_error_code() === 'imwbd_exists' ? 'exists' : 'fail', 'msg' => $d->get_error_message() ) ); }
				$got = array();
				if ( has_post_thumbnail( $d ) ) { $got[] = 'poster'; }
				if ( get_post_field( 'post_content', $d ) !== '' ) { $got[] = 'story'; }
				if ( get_post_meta( $d, '_imwbd_runtime', true ) || get_post_meta( $d, '_imwbd_director', true ) || get_post_meta( $d, '_imwbd_cast', true ) || get_post_meta( $d, '_imwbd_rating', true ) ) { $got[] = 'details'; }
				if ( get_post_meta( $d, '_imwbd_shots', true ) ) { $got[] = 'screenshots'; }
				wp_send_json_success( array( 'state' => 'draft', 'title' => html_entity_decode( get_the_title( $d ), ENT_QUOTES, 'UTF-8' ), 'id' => $d, 'got' => $got ? implode( ', ', $got ) : 'title only' ) );
			}
			if ( is_wp_error( $r ) ) {
				wp_send_json_success( array( 'state' => $r->get_error_code() === 'imwbd_exists' ? 'exists' : 'fail', 'msg' => $r->get_error_message() ) );
			}
			wp_send_json_success( array( 'state' => 'ok', 'title' => html_entity_decode( get_the_title( $r ), ENT_QUOTES, 'UTF-8' ), 'id' => $r ) );

		case 'import':
			@set_time_limit( 120 );
			$ref    = isset( $in['ref'] ) ? sanitize_text_field( $in['ref'] ) : '';
			$status = ( isset( $in['status'] ) && $in['status'] === 'publish' && current_user_can( 'publish_posts' ) ) ? 'publish' : 'draft';
			if ( ! empty( $in['anime'] ) ) { $GLOBALS['imwbd_force_anime'] = 1; }
			$r = imwbd_tmdb_import( $ref, $type, 0, $status );
			if ( is_wp_error( $r ) ) {
				$ex = (int) $r->get_error_data();
				wp_send_json_error( array( 'msg' => $r->get_error_message(), 'existing' => $ex ? imwbd_cc_item( get_post( $ex ) ) : null ) );
			}
			wp_send_json_success( imwbd_cc_item( get_post( $r ) ) );

		case 'fetch':
			@set_time_limit( 120 );
			$r = imwbd_tmdb_import( isset( $in['ref'] ) ? sanitize_text_field( $in['ref'] ) : '', get_post_type( $id ), $id );
			if ( is_wp_error( $r ) ) { $fail( $r->get_error_message() ); }
			wp_send_json_success( array( 'id' => $id ) );

		case 'fetch_links':
			$r = imwbd_fj_sync( $id, true, 'manual' );
			if ( is_wp_error( $r ) ) { $fail( $r->get_error_message() ); }
			wp_send_json_success( array( 'id' => $id, 'count' => $r['links'], 'episodes' => $r['episodes'] ) );

		case 'fetch_links_step':
			wp_send_json_success( imwbd_fj_series_step( $id, 3 ) );

		case 'recat_bulk':
			$off = isset( $in['offset'] ) ? absint( $in['offset'] ) : 0;
			$n   = imwbd_recat_batch( $off, 25 );
			$out = array( 'n' => $n, 'next' => $off + $n, 'done' => $n < 25 );
			if ( $out['done'] ) {
				$out['counts'] = array();
				foreach ( array( 'Dual Audio', 'Hindi Dubbed', 'HEVC Collection', 'IMDb Top 250 Movies' ) as $cn ) { $tt = get_term_by( 'name', $cn, 'collections' ); $out['counts'][ $cn ] = $tt ? (int) $tt->count : 0; }
			}
			wp_send_json_success( $out );

		case 'fetch_bulk':
			$done = ( isset( $in['done'] ) && is_array( $in['done'] ) ) ? array_map( 'absint', $in['done'] ) : array();
			$ids  = get_posts( array( 'post_type' => $types, 'post_status' => array( 'publish', 'draft', 'pending', 'private', 'future' ), 'numberposts' => -1, 'fields' => 'ids', 'post__not_in' => $done ? $done : array( 0 ), 'orderby' => 'date', 'order' => 'DESC' ) );
			$todo = array();
			foreach ( $ids as $pid ) {
				if ( current_user_can( 'edit_post', $pid ) && ! array_filter( (array) get_post_meta( $pid, '_imwbd_links', true ), 'is_array' ) ) { $todo[] = $pid; }
			}
			$res = array(); $tried = array();
			foreach ( array_slice( $todo, 0, 3 ) as $pid ) {
				$r = imwbd_fj_sync( $pid, false ); $tried[] = $pid;
				$res[] = array( 'title' => html_entity_decode( get_the_title( $pid ), ENT_QUOTES, 'UTF-8' ), 'ok' => ! is_wp_error( $r ), 'msg' => is_wp_error( $r ) ? $r->get_error_message() : imwbd_fj_msg( $r ) );
			}
			wp_send_json_success( array( 'tried' => $tried, 'results' => $res, 'remaining' => max( 0, count( $todo ) - count( $tried ) ) ) );

		case 'settings_get':
			if ( ! current_user_can( 'manage_options' ) ) { $fail( 'Not allowed' ); }
			wp_send_json_success( imwbd_cc_settings_values() );

		case 'settings_save':
			if ( ! current_user_can( 'manage_options' ) ) { $fail( 'Not allowed' ); }
			$cur = imwbd_cc_settings_values();
			foreach ( $cur as $k => $v ) { if ( array_key_exists( $k, $in ) && is_scalar( $in[ $k ] ) ) { $cur[ $k ] = (string) $in[ $k ]; } }
			update_option( 'imwbd_options', imwbd_sanitize_options( $cur ) );
			wp_send_json_success( imwbd_cc_settings_values() );
	}
	$fail( 'Unknown action' );
} );
