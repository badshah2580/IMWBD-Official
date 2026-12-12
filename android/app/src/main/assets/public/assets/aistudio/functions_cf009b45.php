<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
define( 'IMWBD_VER', wp_get_theme()->get( 'Version' ) );

/* ---------- Options helper ---------- */
function imwbd_opt( $key, $default = '' ) {
	$o = get_option( 'imwbd_options', array() );
	return ( isset( $o[ $key ] ) && $o[ $key ] !== '' ) ? $o[ $key ] : $default;
}
/** Home row sizes: array( mobile, desktop ). Desktop falls back to the mobile number until it is set. */
function imwbd_row_counts( $prefix ) {
	$m = max( 1, (int) imwbd_opt( $prefix . '_home_count', 10 ) );
	$d = max( 1, (int) imwbd_opt( $prefix . '_home_count_d', $m ) );
	return array( $m, $d );
}
/** CSS that trims a home row to the mobile (up to 720px) or desktop number of cards. */
function imwbd_row_css( $id, $m, $d ) {
	$css = '';
	if ( $d < $m ) { $css .= '@media(min-width:721px){#' . $id . '>*:nth-child(n+' . ( $d + 1 ) . '){display:none}}'; }
	if ( $m < $d ) { $css .= '@media(max-width:720px){#' . $id . '>*:nth-child(n+' . ( $m + 1 ) . '){display:none}}'; }
	return $css ? '<style>' . $css . '</style>' : '';
}
function imwbd_meta( $key, $id = 0 ) {
	return get_post_meta( $id ? $id : get_the_ID(), '_imwbd_' . $key, true );
}
/** Resolution rank of a link: 4K/2160p highest, then 1080p, 720p, 480p, 360p; unknown last. */
function imwbd_q_rank( $l ) {
	$t = strtolower( ( isset( $l['quality'] ) ? $l['quality'] : '' ) . ' ' . ( isset( $l['label'] ) ? $l['label'] : '' ) );
	if ( preg_match( '/(\d{3,4})\s?p/', $t, $m ) ) { return (int) $m[1]; }
	if ( preg_match( '/\b(4k|uhd)\b/', $t ) ) { return 2160; }
	if ( preg_match( '/\b(2k|qhd)\b/', $t ) ) { return 1440; }
	if ( preg_match( '/\b(fhd|full\s?hd)\b/', $t ) ) { return 1080; }
	if ( preg_match( '/\bhd\b/', $t ) ) { return 720; }
	return 0;
}
/** Sort links: series keep season/episode order, inside each the best quality comes first. */
/** Heading for a quality group. */
function imwbd_q_label( $rank ) {
	if ( $rank >= 2160 ) { return '4K 2160p'; }
	return $rank > 0 ? $rank . 'p' : 'Other';
}
/** Sort links. $by_quality = true (series): best quality first, and inside each quality the episodes in order. */
function imwbd_sort_links( $links, $by_quality = false ) {
	$links = array_values( array_filter( (array) $links, 'is_array' ) );
	$rows  = array();
	foreach ( $links as $i => $l ) {
		$lab = isset( $l['label'] ) ? (string) $l['label'] : '';
		$sn  = $en = 0;
		if ( preg_match( '/S(\d+)\s?E(\d+)/i', $lab, $m ) ) { $sn = (int) $m[1]; $en = (int) $m[2]; }
		elseif ( preg_match( '/S(\d+)\b/i', $lab, $m ) ) { $sn = (int) $m[1]; }
		$sz = ( isset( $l['size'] ) && preg_match( '/(\d+(?:\.\d+)?)\s?(GB|MB)/i', $l['size'], $m ) ) ? (float) $m[1] * ( strtoupper( $m[2] ) === 'GB' ? 1024 : 1 ) : 0;
		$rows[] = array( $sn, $en, imwbd_q_rank( $l ), $sz, $i, $l );
	}
	usort( $rows, function ( $a, $b ) use ( $by_quality ) {
		if ( $by_quality ) {
			if ( $a[2] !== $b[2] ) { return $b[2] - $a[2]; }
			foreach ( array( 0, 1 ) as $k ) { if ( $a[ $k ] !== $b[ $k ] ) { return $a[ $k ] - $b[ $k ]; } }
			return $a[4] - $b[4];
		}
		foreach ( array( 0, 1 ) as $k ) { if ( $a[ $k ] !== $b[ $k ] ) { return $a[ $k ] - $b[ $k ]; } }
		if ( $a[2] !== $b[2] ) { return $b[2] - $a[2]; }
		if ( $a[3] !== $b[3] ) { return $b[3] > $a[3] ? 1 : -1; }
		return $a[4] - $b[4];
	} );
	return array_map( function ( $r ) { return $r[5]; }, $rows );
}
function imwbd_initial( $text ) {
	return function_exists( 'mb_substr' ) ? mb_substr( $text, 0, 1 ) : substr( $text, 0, 1 );
}
function imwbd_ph( $id = 0 ) {
	$id = $id ? $id : get_the_ID();
	$h  = ( (int) $id * 47 ) % 360;
	return '<div class="ph" style="background:linear-gradient(160deg,hsl(' . (int) $h . ',45%,34%),hsl(' . (int) $h . ',50%,12%))">' . esc_html( imwbd_initial( get_the_title( $id ) ) ) . '</div>';
}
function imwbd_embed_url( $url ) {
	if ( preg_match( '~(?:youtube\.com/watch\?v=|youtu\.be/)([\w-]{6,})~', $url, $m ) ) {
		return 'https://www.youtube.com/embed/' . $m[1];
	}
	return $url;
}
/* YouTube needs the site origin as referrer, or it shows "Video player configuration error" (Error 153). */
function imwbd_iframe_ref( $url ) {
	return preg_match( '~(youtube\.com|youtube-nocookie\.com|youtu\.be)~i', (string) $url ) ? 'strict-origin-when-cross-origin' : 'no-referrer';
}


/* ---------- SVG icons (no emoji) ---------- */
function imwbd_icon( $name, $size = 18 ) {
	$paths = array(
		'search'  => '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
		'menu'    => '<path d="M3 6h18M3 12h18M3 18h18"/>',
		'star'    => '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor" stroke="none"/>',
		'play'    => '<path d="M8 5l12 7-12 7z" fill="currentColor" stroke="none"/>',
		'download'=> '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
		'right'   => '<path d="M9 6l6 6-6 6"/>',
		'left'    => '<path d="M15 6l-6 6 6 6"/>',
		'up'      => '<path d="M6 15l6-6 6 6"/>',
		'mail'    => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
		'film'    => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
		'tv'      => '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
		'clock'   => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
		'calendar'=> '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
		'globe'   => '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
		'share'   => '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>',
		'info'    => '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
		'users'   => '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.5 2.3 3.5 5.2"/>',
		'link'    => '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		'image'   => '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
		'video'   => '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
		'fb'      => '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" fill="currentColor" stroke="none"/>',
		'x'       => '<path d="M5 5l14 14M19 5L5 19"/>',
		'pin'     => '<path d="M12 21v-7"/><circle cx="12" cy="9" r="5"/>',
	);
	if ( ! isset( $paths[ $name ] ) ) { return ''; }
	return '<svg class="ic" width="' . (int) $size . '" height="' . (int) $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $paths[ $name ] . '</svg>';
}

/* ---------- Setup ---------- */
add_action( 'after_setup_theme', function () {
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption' ) );
	add_theme_support( 'custom-logo', array( 'height' => 40, 'width' => 200, 'flex-width' => true, 'flex-height' => true ) );
	register_nav_menus( array( 'primary' => __( 'Primary Menu', 'imwbd' ) ) );
	add_image_size( 'imwbd-poster', 300, 430, true );
	add_image_size( 'imwbd-thumb', 160, 200, true );
} );

add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'imwbd', get_stylesheet_uri(), array(), IMWBD_VER );
	$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
	if ( $accent ) { wp_add_inline_style( 'imwbd', ':root{--red:' . $accent . '}' ); }
	wp_enqueue_script( 'imwbd', get_template_directory_uri() . '/assets/theme.js', array(), IMWBD_VER, true );
	if ( imwbd_opt( 'fonts', '1' ) === '1' ) {
		wp_enqueue_style( 'imwbd-fonts', 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap', array(), null );
	}
	wp_enqueue_style( 'imwbd-motion', get_template_directory_uri() . '/assets/motion.css', array( 'imwbd' ), IMWBD_VER );
	wp_enqueue_script( 'imwbd-motion', get_template_directory_uri() . '/assets/motion.js', array( 'imwbd' ), IMWBD_VER, true );
	wp_localize_script( 'imwbd-motion', 'IMWBD_UI', array(
		'motion' => imwbd_opt( 'motion', '1' ) === '1' ? 1 : 0,
		'dl'     => __( 'Download', 'imwbd' ),
		'copy'   => __( 'Copy link', 'imwbd' ),
		'copied' => __( 'Link copied', 'imwbd' ),
		'share'  => __( 'Share', 'imwbd' ),
	) );
	if ( is_singular() && comments_open() && get_option( 'thread_comments' ) ) { wp_enqueue_script( 'comment-reply' ); }
} );

add_filter( 'language_attributes', function ( $out ) {
	return ( ! is_admin() && imwbd_opt( 'fonts', '1' ) === '1' ) ? $out . ' class="ff"' : $out;
} );
add_action( 'wp_head', function () {
	if ( imwbd_opt( 'fonts', '1' ) === '1' ) { echo '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' . "\n"; }
	$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
	echo '<meta name="theme-color" content="' . esc_attr( $accent ? $accent : '#0e1215' ) . '">' . "\n";
}, 1 );

add_filter( 'body_class', function ( $c ) {
	if ( is_singular( array( 'movies', 'tvshows' ) ) && imwbd_opt( 'page_bg', '1' ) === '1' && ( has_post_thumbnail() || imwbd_meta( 'backdrop', get_queried_object_id() ) ) ) { $c[] = 'has-pgbg'; }
	return $c;
} );

/* ---------- Post types and taxonomies ---------- */
function imwbd_register_types() {
	register_post_type( 'movies', array(
		'labels' => array( 'name' => __( 'Movies', 'imwbd' ), 'singular_name' => __( 'Movie', 'imwbd' ), 'add_new_item' => __( 'Add New Movie', 'imwbd' ) ),
		'public' => true, 'has_archive' => true, 'menu_icon' => 'dashicons-video-alt2', 'menu_position' => 5,
		'rewrite' => array( 'slug' => 'movies' ), 'supports' => array( 'title', 'editor', 'thumbnail', 'comments' ), 'show_in_rest' => true,
	) );
	register_post_type( 'tvshows', array(
		'labels' => array( 'name' => __( 'TV Series', 'imwbd' ), 'singular_name' => __( 'TV Series', 'imwbd' ), 'add_new_item' => __( 'Add New Series', 'imwbd' ) ),
		'public' => true, 'has_archive' => true, 'menu_icon' => 'dashicons-format-video', 'menu_position' => 6,
		'rewrite' => array( 'slug' => 'tvshows' ), 'supports' => array( 'title', 'editor', 'thumbnail', 'comments' ), 'show_in_rest' => true,
	) );
	register_taxonomy( 'genres', array( 'movies', 'tvshows' ), array(
		'labels' => array( 'name' => __( 'Genres', 'imwbd' ), 'singular_name' => __( 'Genre', 'imwbd' ) ),
		'hierarchical' => true, 'public' => true, 'rewrite' => array( 'slug' => 'genre' ), 'show_in_rest' => true, 'show_admin_column' => true,
	) );
	register_taxonomy( 'collections', array( 'movies', 'tvshows' ), array(
		'labels' => array( 'name' => __( 'Categories', 'imwbd' ), 'singular_name' => __( 'Category', 'imwbd' ) ),
		'hierarchical' => true, 'public' => true, 'rewrite' => array( 'slug' => 'category' ), 'show_in_rest' => true, 'show_admin_column' => true,
	) );
}
add_action( 'init', 'imwbd_register_types' );
add_action( 'after_switch_theme', function () { imwbd_register_types(); flush_rewrite_rules(); } );

/* ---------- Details meta box ---------- */
add_action( 'add_meta_boxes', function () {
	foreach ( array( 'movies', 'tvshows' ) as $pt ) {
		add_meta_box( 'imwbd_details', __( 'Details', 'imwbd' ), 'imwbd_box_details', $pt, 'normal', 'high' );
		add_meta_box( 'imwbd_servers', __( 'Player servers', 'imwbd' ), 'imwbd_box_servers', $pt, 'normal', 'default' );
		add_meta_box( 'imwbd_links', __( 'Links', 'imwbd' ), 'imwbd_box_links', $pt, 'normal', 'default' );
		add_meta_box( 'imwbd_people', __( 'Cast and director (with photos)', 'imwbd' ), 'imwbd_box_people', $pt, 'normal', 'default' );
		add_meta_box( 'imwbd_media', __( 'Screenshots and trailer', 'imwbd' ), 'imwbd_box_media', $pt, 'normal', 'default' );
		add_meta_box( 'imwbd_flags', __( 'Show on home page', 'imwbd' ), 'imwbd_box_flags', $pt, 'side', 'high' );
	}
} );

function imwbd_field( $post, $key, $label, $half = true ) {
	printf( '<p style="width:%s;display:inline-block;vertical-align:top;margin:6px 0"><label><strong>%s</strong><br><input type="text" name="imwbd_%s" value="%s" style="width:96%%"></label></p>',
		$half ? '32%' : '98%', esc_html( $label ), esc_attr( $key ), esc_attr( get_post_meta( $post->ID, '_imwbd_' . $key, true ) ) );
}
function imwbd_box_details( $post ) {
	wp_nonce_field( 'imwbd_save', 'imwbd_nonce' );
	imwbd_field( $post, 'quality', __( 'Quality label (e.g. Dual Audio ORG)', 'imwbd' ) );
	imwbd_field( $post, 'rating', __( 'Rating (0-10)', 'imwbd' ) );
	imwbd_field( $post, 'year', __( 'Year', 'imwbd' ) );
	imwbd_field( $post, 'runtime', __( 'Runtime (minutes)', 'imwbd' ) );
	imwbd_field( $post, 'director', __( 'Director', 'imwbd' ) );
	imwbd_field( $post, 'language', __( 'Language', 'imwbd' ) );
	imwbd_field( $post, 'original', __( 'Original title', 'imwbd' ), false );
	imwbd_field( $post, 'cast', __( 'Cast (comma separated)', 'imwbd' ), false );
}
function imwbd_rep_row( $key, $cols, $r ) {
	echo '<div class="imwbd-row" style="display:flex;gap:6px;margin-bottom:6px">';
	foreach ( $cols as $f => $label ) {
		printf( '<input type="text" name="imwbd_%s[%s][]" value="%s" placeholder="%s" style="flex:1">',
			esc_attr( $key ), esc_attr( $f ), esc_attr( isset( $r[ $f ] ) ? $r[ $f ] : '' ), esc_attr( $label ) );
	}
	echo '<button type="button" class="button imwbd-del">&times;</button></div>';
}
function imwbd_repeater( $post, $key, $cols ) {
	static $script = false;
	$rows = get_post_meta( $post->ID, '_imwbd_' . $key, true );
	echo '<div class="imwbd-rep" data-key="' . esc_attr( $key ) . '">';
	foreach ( (array) $rows as $r ) { if ( is_array( $r ) ) { imwbd_rep_row( $key, $cols, $r ); } }
	echo '</div><button type="button" class="button imwbd-add" data-key="' . esc_attr( $key ) . '">+ ' . esc_html__( 'Add', 'imwbd' ) . '</button>';
	echo '<template id="imwbd-tpl-' . esc_attr( $key ) . '">'; imwbd_rep_row( $key, $cols, array() ); echo '</template>';
	if ( ! $script ) {
		$script = true;
		echo '<script>document.addEventListener("click",function(e){var t=e.target;if(t.classList.contains("imwbd-add")){var k=t.dataset.key;document.querySelector(".imwbd-rep[data-key=\'"+k+"\']").appendChild(document.getElementById("imwbd-tpl-"+k).content.cloneNode(true))}if(t.classList.contains("imwbd-del")){t.parentNode.remove()}});</script>';
	}
}
function imwbd_servers_cols() { return array( 'name' => 'Server name', 'url' => 'Embed URL (https://...)' ); }
function imwbd_links_cols() { return array( 'label' => 'Link name', 'url' => 'URL (https://...)', 'quality' => 'Quality', 'lang' => 'Language', 'size' => 'Size' ); }
function imwbd_people_cols() { return array( 'name' => 'Name', 'role' => 'Character / job', 'url' => 'Photo URL (https://...)', 'grp' => 'Director or Cast' ); }
function imwbd_box_people( $post ) { imwbd_repeater( $post, 'people', imwbd_people_cols() ); echo '<p class="description">' . esc_html__( 'Filled automatically by TMDB import. Group: write Director or Cast.', 'imwbd' ) . '</p>'; }
function imwbd_box_servers( $post ) { imwbd_repeater( $post, 'servers', imwbd_servers_cols() ); echo '<p class="description">' . esc_html__( 'Each server becomes a button above the player.', 'imwbd' ) . '</p>'; }
function imwbd_box_links( $post ) { imwbd_repeater( $post, 'links', imwbd_links_cols() ); }
function imwbd_box_media( $post ) {
	imwbd_field( $post, 'trailer', __( 'Trailer URL (YouTube or embed link)', 'imwbd' ), false );
	imwbd_field( $post, 'backdrop', __( 'Slider image URL (optional, wide image)', 'imwbd' ), false );
	printf( '<p><label><strong>%s</strong><br><textarea name="imwbd_shots" rows="5" style="width:98%%">%s</textarea></label></p>',
		esc_html__( 'Screenshot image URLs (one per line)', 'imwbd' ), esc_textarea( get_post_meta( $post->ID, '_imwbd_shots', true ) ) );
}
function imwbd_box_flags( $post ) {
	foreach ( array( 'slider' => __( 'Show in home slider', 'imwbd' ), 'featured' => __( 'Show in Featured row', 'imwbd' ) ) as $k => $label ) {
		printf( '<p><label><input type="checkbox" name="imwbd_%s" value="1" %s> %s</label></p>', esc_attr( $k ), checked( get_post_meta( $post->ID, '_imwbd_' . $k, true ), '1', false ), esc_html( $label ) );
	}
}
function imwbd_collect( $key, $cols ) {
	$out = array();
	if ( empty( $_POST[ 'imwbd_' . $key ] ) || ! is_array( $_POST[ 'imwbd_' . $key ] ) ) { return $out; }
	$in = wp_unslash( $_POST[ 'imwbd_' . $key ] );
	$first = reset( $in );
	if ( ! is_array( $first ) ) { return $out; }
	$n = count( $first );
	for ( $i = 0; $i < $n; $i++ ) {
		$row = array(); $any = false;
		foreach ( $cols as $f => $l ) {
			$v = ( isset( $in[ $f ][ $i ] ) && is_string( $in[ $f ][ $i ] ) ) ? $in[ $f ][ $i ] : '';
			$v = ( $f === 'url' ) ? esc_url_raw( $v ) : sanitize_text_field( $v );
			if ( $v !== '' ) { $any = true; }
			$row[ $f ] = $v;
		}
		if ( $any ) { $out[] = $row; }
	}
	return $out;
}
add_action( 'save_post', function ( $post_id ) {
	if ( ! isset( $_POST['imwbd_nonce'] ) || ! wp_verify_nonce( $_POST['imwbd_nonce'], 'imwbd_save' ) ) { return; }
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) { return; }
	if ( ! current_user_can( 'edit_post', $post_id ) ) { return; }
	foreach ( array( 'quality', 'rating', 'year', 'runtime', 'director', 'language', 'original', 'cast' ) as $k ) {
		update_post_meta( $post_id, '_imwbd_' . $k, isset( $_POST[ 'imwbd_' . $k ] ) ? sanitize_text_field( wp_unslash( $_POST[ 'imwbd_' . $k ] ) ) : '' );
	}
	foreach ( array( 'trailer', 'backdrop' ) as $k ) {
		update_post_meta( $post_id, '_imwbd_' . $k, isset( $_POST[ 'imwbd_' . $k ] ) ? esc_url_raw( wp_unslash( $_POST[ 'imwbd_' . $k ] ) ) : '' );
	}
	$shots = array();
	if ( isset( $_POST['imwbd_shots'] ) ) {
		foreach ( preg_split( '/\r\n|\r|\n/', wp_unslash( $_POST['imwbd_shots'] ) ) as $line ) {
			$u = esc_url_raw( trim( $line ) );
			if ( $u ) { $shots[] = $u; }
		}
	}
	update_post_meta( $post_id, '_imwbd_shots', implode( "\n", $shots ) );
	foreach ( array( 'slider', 'featured' ) as $k ) {
		update_post_meta( $post_id, '_imwbd_' . $k, isset( $_POST[ 'imwbd_' . $k ] ) ? '1' : '' );
	}
	update_post_meta( $post_id, '_imwbd_servers', imwbd_collect( 'servers', imwbd_servers_cols() ) );
	update_post_meta( $post_id, '_imwbd_links', imwbd_collect( 'links', imwbd_links_cols() ) );
	imwbd_retitle_from_links( $post_id );
	update_post_meta( $post_id, '_imwbd_people', imwbd_collect( 'people', imwbd_people_cols() ) );
} );

/* ---------- Options page ---------- */
add_action( 'admin_menu', function () {
	add_menu_page( __( 'IMWBD Options', 'imwbd' ), 'IMWBD', 'manage_options', 'imwbd-options', 'imwbd_options_page', 'dashicons-admin-appearance', 58 );
} );
add_action( 'admin_init', function () {
	register_setting( 'imwbd_group', 'imwbd_options', array( 'sanitize_callback' => 'imwbd_sanitize_options' ) );
} );
function imwbd_sanitize_options( $in ) {
	$in = is_array( $in ) ? $in : array();
	$accent = isset( $in['accent'] ) ? sanitize_hex_color( $in['accent'] ) : '';
	return array(
		'accent'         => $accent ? $accent : '#d01c1c',
		'slider_count'   => min( 12, max( 1, absint( isset( $in['slider_count'] ) ? $in['slider_count'] : 6 ) ) ),
		'featured_count' => min( 20, max( 1, absint( isset( $in['featured_count'] ) ? $in['featured_count'] : 10 ) ) ),
		'show_az'        => ! empty( $in['show_az'] ) ? '1' : '0',
		'anime_menu'     => ! empty( $in['anime_menu'] ) ? '1' : '0',
		'app_on' => ! empty( $in['app_on'] ) ? '1' : '0',
		'app_menu' => ! empty( $in['app_menu'] ) ? '1' : '0',
		'app_footer' => ! empty( $in['app_footer'] ) ? '1' : '0',
		'app_review_auto' => ! empty( $in['app_review_auto'] ) ? '1' : '0',
		'app_apk' => isset( $in['app_apk'] ) ? esc_url_raw( trim( $in['app_apk'] ) ) : '',
		'app_title' => isset( $in['app_title'] ) ? sanitize_text_field( $in['app_title'] ) : '',
		'app_dev' => isset( $in['app_dev'] ) ? sanitize_text_field( $in['app_dev'] ) : '',
		'app_ver' => isset( $in['app_ver'] ) ? sanitize_text_field( $in['app_ver'] ) : '',
		'app_size' => isset( $in['app_size'] ) ? sanitize_text_field( $in['app_size'] ) : '',
		'app_android' => isset( $in['app_android'] ) ? sanitize_text_field( $in['app_android'] ) : '',
		'app_updated' => isset( $in['app_updated'] ) ? sanitize_text_field( $in['app_updated'] ) : '',
		'app_desc' => isset( $in['app_desc'] ) ? mb_substr( sanitize_text_field( $in['app_desc'] ), 0, 300 ) : '',
		'app_telegram' => isset( $in['app_telegram'] ) ? esc_url_raw( trim( $in['app_telegram'] ) ) : '',
		'app_facebook' => isset( $in['app_facebook'] ) ? esc_url_raw( trim( $in['app_facebook'] ) ) : '',
		'pwa_on'         => ! empty( $in['pwa_on'] ) ? '1' : '0',
		'pwa_banner'     => ! empty( $in['pwa_banner'] ) ? '1' : '0',
		'pwa_name'       => isset( $in['pwa_name'] ) ? sanitize_text_field( $in['pwa_name'] ) : '',
		'pwa_short'      => isset( $in['pwa_short'] ) ? mb_substr( sanitize_text_field( $in['pwa_short'] ), 0, 12 ) : '',
		'anime_split'    => ! empty( $in['anime_split'] ) ? '1' : '0',
		'anime_home'     => ! empty( $in['anime_home'] ) ? '1' : '0',
		'anime_home_count' => min( 20, max( 1, absint( isset( $in['anime_home_count'] ) ? $in['anime_home_count'] : 10 ) ) ),
		'anime_home_count_d' => min( 20, max( 1, absint( isset( $in['anime_home_count_d'] ) ? $in['anime_home_count_d'] : ( isset( $in['anime_home_count'] ) ? $in['anime_home_count'] : 10 ) ) ) ),
		'movies_title'   => ( isset( $in['movies_title'] ) && trim( $in['movies_title'] ) !== '' ) ? sanitize_text_field( $in['movies_title'] ) : 'Latest Movies',
		'movies_home'    => ! empty( $in['movies_home'] ) ? '1' : '0',
		'movies_home_count' => min( 40, max( 1, absint( isset( $in['movies_home_count'] ) ? $in['movies_home_count'] : 10 ) ) ),
		'movies_home_count_d' => min( 40, max( 1, absint( isset( $in['movies_home_count_d'] ) ? $in['movies_home_count_d'] : ( isset( $in['movies_home_count'] ) ? $in['movies_home_count'] : 10 ) ) ) ),
		'series_title'   => ( isset( $in['series_title'] ) && trim( $in['series_title'] ) !== '' ) ? sanitize_text_field( $in['series_title'] ) : 'TV & Web Series',
		'series_home'    => ! empty( $in['series_home'] ) ? '1' : '0',
		'series_home_count' => min( 40, max( 1, absint( isset( $in['series_home_count'] ) ? $in['series_home_count'] : 10 ) ) ),
		'series_home_count_d' => min( 40, max( 1, absint( isset( $in['series_home_count_d'] ) ? $in['series_home_count_d'] : ( isset( $in['series_home_count'] ) ? $in['series_home_count'] : 10 ) ) ) ),
		'anime_title'    => ( isset( $in['anime_title'] ) && trim( $in['anime_title'] ) !== '' ) ? sanitize_text_field( $in['anime_title'] ) : 'Anime',
		'show_sidebar'   => ! empty( $in['show_sidebar'] ) ? '1' : '0',
		'page_bg'        => ! empty( $in['page_bg'] ) ? '1' : '0',
		'motion'         => ! empty( $in['motion'] ) ? '1' : '0',
		'fonts'          => ! empty( $in['fonts'] ) ? '1' : '0',
		'footer_email'   => isset( $in['footer_email'] ) ? sanitize_email( $in['footer_email'] ) : '',
		'footer_notice'  => isset( $in['footer_notice'] ) ? wp_kses_post( $in['footer_notice'] ) : '',
		'tmdb_key'       => isset( $in['tmdb_key'] ) ? sanitize_text_field( $in['tmdb_key'] ) : '',
		'omdb_key'       => isset( $in['omdb_key'] ) ? sanitize_text_field( $in['omdb_key'] ) : '',
		'tmdb_lang'      => ( isset( $in['tmdb_lang'] ) && preg_match( '/^[a-z]{2}(-[A-Z]{2})?$/', trim( $in['tmdb_lang'] ) ) ) ? trim( $in['tmdb_lang'] ) : 'en-US',
		'import_year'    => ! empty( $in['import_year'] ) ? '1' : '0',
		'suffix_movie'   => isset( $in['suffix_movie'] ) ? sanitize_text_field( $in['suffix_movie'] ) : '',
		'suffix_tv'      => isset( $in['suffix_tv'] ) ? sanitize_text_field( $in['suffix_tv'] ) : '',
		'fj_source'      => isset( $in['fj_source'] ) ? esc_url_raw( trim( $in['fj_source'] ) ) : 'https://fojik.com/',
		'fj_source_more' => isset( $in['fj_source_more'] ) ? implode( ', ', array_values( array_filter( array_map( function ( $e ) { $pp = explode( '|', $e, 2 ); $u = trim( $pp[0] ); if ( $u === '' ) { return ''; } if ( ! preg_match( '#^https?://#i', $u ) ) { $u = 'https://' . $u; } $u = esc_url_raw( $u ); $sq = isset( $pp[1] ) ? trim( sanitize_text_field( $pp[1] ) ) : ''; return $sq !== '' ? $u . ' | ' . $sq : $u; }, preg_split( '/[\r\n,]+/', (string) $in['fj_source_more'] ) ) ) ) ) : '',
		'sh_on'          => ! empty( $in['sh_on'] ) ? '1' : '0',
		'sh_api'         => isset( $in['sh_api'] ) ? ( preg_match( '#^https?://#i', trim( $in['sh_api'] ) ) ? sanitize_text_field( trim( $in['sh_api'] ) ) : '' ) : '',
		'sh_key'         => isset( $in['sh_key'] ) ? sanitize_text_field( $in['sh_key'] ) : '',
		'fj_search'      => isset( $in['fj_search'] ) ? sanitize_text_field( $in['fj_search'] ) : '',
		'fj_auto'        => ! empty( $in['fj_auto'] ) ? '1' : '0',
		'auto_cats'      => ! empty( $in['auto_cats'] ) ? '1' : '0',
		'shots_count'    => min( 10, max( 0, absint( isset( $in['shots_count'] ) ? $in['shots_count'] : 4 ) ) ),
	);
}
function imwbd_options_page() {
	if ( ! current_user_can( 'manage_options' ) ) { return; }
	?>
	<div class="wrap"><h1><?php esc_html_e( 'IMWBD Options', 'imwbd' ); ?></h1>
	<?php if ( isset( $_GET['imwbd_msg'] ) ) : ?><div class="notice notice-success"><p><?php echo $_GET['imwbd_msg'] === 'demo_added' ? esc_html__( 'Demo content added. Open your home page to see it.', 'imwbd' ) : esc_html__( 'Demo content removed.', 'imwbd' ); ?></p></div><?php endif; ?>
	<p><?php esc_html_e( 'Logo: Appearance > Customize > Site Identity.', 'imwbd' ); ?></p>
	<form method="post" action="options.php"><?php settings_fields( 'imwbd_group' ); ?>
	<table class="form-table">
		<tr><th><?php esc_html_e( 'Accent color', 'imwbd' ); ?></th><td><input type="text" name="imwbd_options[accent]" value="<?php echo esc_attr( imwbd_opt( 'accent', '#d01c1c' ) ); ?>"></td></tr>
		<tr><th><?php esc_html_e( 'Slider items', 'imwbd' ); ?></th><td><input type="number" min="1" max="12" name="imwbd_options[slider_count]" value="<?php echo esc_attr( imwbd_opt( 'slider_count', 6 ) ); ?>"></td></tr>
		<tr><th><?php esc_html_e( 'Featured items', 'imwbd' ); ?></th><td><input type="number" min="1" max="20" name="imwbd_options[featured_count]" value="<?php echo esc_attr( imwbd_opt( 'featured_count', 10 ) ); ?>"></td></tr>
		<tr><th><?php esc_html_e( 'Movies section', 'imwbd' ); ?></th><td>
			<p><label><?php esc_html_e( 'Name', 'imwbd' ); ?> <input type="text" class="regular-text" name="imwbd_options[movies_title]" value="<?php echo esc_attr( imwbd_opt( 'movies_title', 'Latest Movies' ) ); ?>"></label></p>
			<p><label><input type="checkbox" name="imwbd_options[movies_home]" value="1" <?php checked( imwbd_opt( 'movies_home', '1' ), '1' ); ?>> <?php esc_html_e( 'Show a Movies row on the home page', 'imwbd' ); ?></label> &nbsp; <?php esc_html_e( 'Mobile', 'imwbd' ); ?> <input type="number" min="1" max="40" name="imwbd_options[movies_home_count]" value="<?php echo esc_attr( imwbd_opt( 'movies_home_count', 10 ) ); ?>"> <?php esc_html_e( 'Desktop', 'imwbd' ); ?> <input type="number" min="1" max="40" name="imwbd_options[movies_home_count_d]" value="<?php echo esc_attr( imwbd_row_counts( 'movies' )[1] ); ?>"> <?php esc_html_e( 'items', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Series section', 'imwbd' ); ?></th><td>
			<p><label><?php esc_html_e( 'Name', 'imwbd' ); ?> <input type="text" class="regular-text" name="imwbd_options[series_title]" value="<?php echo esc_attr( imwbd_opt( 'series_title', 'TV & Web Series' ) ); ?>"></label></p>
			<p><label><input type="checkbox" name="imwbd_options[series_home]" value="1" <?php checked( imwbd_opt( 'series_home', '1' ), '1' ); ?>> <?php esc_html_e( 'Show a Series row on the home page', 'imwbd' ); ?></label> &nbsp; <?php esc_html_e( 'Mobile', 'imwbd' ); ?> <input type="number" min="1" max="40" name="imwbd_options[series_home_count]" value="<?php echo esc_attr( imwbd_opt( 'series_home_count', 10 ) ); ?>"> <?php esc_html_e( 'Desktop', 'imwbd' ); ?> <input type="number" min="1" max="40" name="imwbd_options[series_home_count_d]" value="<?php echo esc_attr( imwbd_row_counts( 'series' )[1] ); ?>"> <?php esc_html_e( 'items', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Anime section', 'imwbd' ); ?></th><td>
			<p><label><?php esc_html_e( 'Name', 'imwbd' ); ?> <input type="text" class="regular-text" name="imwbd_options[anime_title]" value="<?php echo esc_attr( imwbd_anime_title() ); ?>"></label></p>
			<p><label><input type="checkbox" name="imwbd_options[anime_menu]" value="1" <?php checked( imwbd_opt( 'anime_menu', '1' ), '1' ); ?>> <?php esc_html_e( 'Show in the header menu', 'imwbd' ); ?></label></p>
			<p><label><input type="checkbox" name="imwbd_options[anime_home]" value="1" <?php checked( imwbd_opt( 'anime_home', '1' ), '1' ); ?>> <?php esc_html_e( 'Show an Anime row on the home page', 'imwbd' ); ?></label> &nbsp; <?php esc_html_e( 'Mobile', 'imwbd' ); ?> <input type="number" min="1" max="20" name="imwbd_options[anime_home_count]" value="<?php echo esc_attr( imwbd_opt( 'anime_home_count', 10 ) ); ?>"> <?php esc_html_e( 'Desktop', 'imwbd' ); ?> <input type="number" min="1" max="20" name="imwbd_options[anime_home_count_d]" value="<?php echo esc_attr( imwbd_row_counts( 'anime' )[1] ); ?>"> <?php esc_html_e( 'items', 'imwbd' ); ?></p>
			<p><label><input type="checkbox" name="imwbd_options[anime_split]" value="1" <?php checked( imwbd_opt( 'anime_split', '1' ), '1' ); ?>> <?php esc_html_e( 'Keep anime out of the Movies and TV & Web Series sections (home rows and archives)', 'imwbd' ); ?></label></p>
			<p class="description"><?php esc_html_e( 'Everything with the Anime genre or category (series and movies) is listed at /anime/.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'App download page', 'imwbd' ); ?></th><td>
			<p><label><input type="checkbox" name="imwbd_options[app_on]" value="1" <?php checked( imwbd_opt( 'app_on', '1' ), '1' ); ?>> <?php esc_html_e( 'Enable the app page at /app/', 'imwbd' ); ?></label> &nbsp; <label><input type="checkbox" name="imwbd_options[app_menu]" value="1" <?php checked( imwbd_opt( 'app_menu', '1' ), '1' ); ?>> <?php esc_html_e( 'Show an App link in the header menu', 'imwbd' ); ?></label> &nbsp; <label><input type="checkbox" name="imwbd_options[app_footer]" value="1" <?php checked( imwbd_opt( 'app_footer', '1' ), '1' ); ?>> <?php esc_html_e( 'Show the app button in the footer', 'imwbd' ); ?></label></p>
			<p><label><?php esc_html_e( 'APK link (leave empty to use the APK that comes with the theme)', 'imwbd' ); ?><br><input type="url" class="large-text" name="imwbd_options[app_apk]" value="<?php echo esc_attr( imwbd_opt( 'app_apk', '' ) ); ?>" placeholder="https://yoursite.com/wp-content/uploads/IMWBD.apk"></label></p>
			<p><label><?php esc_html_e( 'App name', 'imwbd' ); ?> <input type="text" name="imwbd_options[app_title]" value="<?php echo esc_attr( imwbd_opt( 'app_title', '' ) ); ?>" placeholder="<?php echo esc_attr( imwbd_pwa_name() ); ?>"></label> &nbsp; <label><?php esc_html_e( 'Developer', 'imwbd' ); ?> <input type="text" name="imwbd_options[app_dev]" value="<?php echo esc_attr( imwbd_opt( 'app_dev', '' ) ); ?>" placeholder="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?>"></label></p>
			<p><label><?php esc_html_e( 'Version', 'imwbd' ); ?> <input type="text" size="8" name="imwbd_options[app_ver]" value="<?php echo esc_attr( imwbd_opt( 'app_ver', '1.0.0' ) ); ?>"></label> &nbsp; <label><?php esc_html_e( 'File size', 'imwbd' ); ?> <input type="text" size="8" name="imwbd_options[app_size]" value="<?php echo esc_attr( imwbd_opt( 'app_size', '' ) ); ?>" placeholder="<?php echo esc_attr( imwbd_app_size() ?: '1.3 MB' ); ?>"></label> &nbsp; <label><?php esc_html_e( 'Android', 'imwbd' ); ?> <input type="text" size="8" name="imwbd_options[app_android]" value="<?php echo esc_attr( imwbd_opt( 'app_android', '7.0+' ) ); ?>"></label> &nbsp; <label><?php esc_html_e( 'Updated', 'imwbd' ); ?> <input type="text" size="12" name="imwbd_options[app_updated]" value="<?php echo esc_attr( imwbd_opt( 'app_updated', '' ) ); ?>" placeholder="12 Dec 2026"></label></p>
			<p><label><?php esc_html_e( 'Short description', 'imwbd' ); ?><br><input type="text" class="large-text" maxlength="300" name="imwbd_options[app_desc]" value="<?php echo esc_attr( imwbd_opt( 'app_desc', '' ) ); ?>"></label></p>
			<p><label>Telegram <input type="url" name="imwbd_options[app_telegram]" value="<?php echo esc_attr( imwbd_opt( 'app_telegram', '' ) ); ?>" placeholder="https://t.me/..."></label> &nbsp; <label>Facebook <input type="url" name="imwbd_options[app_facebook]" value="<?php echo esc_attr( imwbd_opt( 'app_facebook', '' ) ); ?>" placeholder="https://facebook.com/..."></label></p>
			<p><label><input type="checkbox" name="imwbd_options[app_review_auto]" value="1" <?php checked( imwbd_opt( 'app_review_auto', '0' ), '1' ); ?>> <?php esc_html_e( 'Publish visitor ratings automatically (otherwise they wait for your approval in IMWBD > App reviews)', 'imwbd' ); ?></label></p>
			<p class="description"><?php esc_html_e( 'The theme already includes your APK (assets/app/IMWBD.apk). To use a newer APK, upload it in Media > Add New (or by FTP) and paste its link above.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Mobile app (PWA)', 'imwbd' ); ?></th><td>
			<p><label><input type="checkbox" name="imwbd_options[pwa_on]" value="1" <?php checked( imwbd_opt( 'pwa_on', '1' ), '1' ); ?>> <?php esc_html_e( 'Enable: installable app, faster repeat visits and an offline page', 'imwbd' ); ?></label></p>
			<p><label><input type="checkbox" name="imwbd_options[pwa_banner]" value="1" <?php checked( imwbd_opt( 'pwa_banner', '1' ), '1' ); ?>> <?php esc_html_e( 'Show the "Add to Home Screen for faster experience" banner', 'imwbd' ); ?></label></p>
			<p><label><?php esc_html_e( 'App name', 'imwbd' ); ?> <input type="text" class="regular-text" name="imwbd_options[pwa_name]" value="<?php echo esc_attr( imwbd_pwa_name() ); ?>"></label> &nbsp; <label><?php esc_html_e( 'Short name', 'imwbd' ); ?> <input type="text" maxlength="12" name="imwbd_options[pwa_short]" value="<?php echo esc_attr( imwbd_pwa_short() ); ?>"></label></p>
			<p class="description"><?php esc_html_e( 'The app icon is your Site Icon (Appearance > Customize > Site Identity). Without one, an icon in your accent colour is drawn automatically.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'A-Z bar', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[show_az]" value="1" <?php checked( imwbd_opt( 'show_az', '1' ), '1' ); ?>> <?php esc_html_e( 'Show', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Sidebar', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[show_sidebar]" value="1" <?php checked( imwbd_opt( 'show_sidebar', '1' ), '1' ); ?>> <?php esc_html_e( 'Show', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Animations', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[motion]" value="1" <?php checked( imwbd_opt( 'motion', '1' ), '1' ); ?>> <?php esc_html_e( 'Scroll reveal, card tilt, page transitions and other motion', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Modern fonts', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[fonts]" value="1" <?php checked( imwbd_opt( 'fonts', '1' ), '1' ); ?>> <?php esc_html_e( 'Sora headings and Inter text (Google Fonts)', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Poster background', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[page_bg]" value="1" <?php checked( imwbd_opt( 'page_bg', '1' ), '1' ); ?>> <?php esc_html_e( 'Show the poster faded behind movie and series pages', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Contact email', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[footer_email]" value="<?php echo esc_attr( imwbd_opt( 'footer_email' ) ); ?>"></td></tr>
		<tr><th><?php esc_html_e( 'Footer notice', 'imwbd' ); ?></th><td><textarea rows="4" class="large-text" name="imwbd_options[footer_notice]"><?php echo esc_textarea( imwbd_opt( 'footer_notice' ) ); ?></textarea></td></tr>
		<tr><th colspan="2"><h2 style="margin:0"><?php esc_html_e( 'Movie import (TMDB / IMDb)', 'imwbd' ); ?></h2></th></tr>
		<tr><th><?php esc_html_e( 'TMDB API key', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[tmdb_key]" value="<?php echo esc_attr( imwbd_opt( 'tmdb_key' ) ); ?>" autocomplete="off"><p class="description"><?php esc_html_e( 'Free: themoviedb.org > Settings > API. Paste the API Key (v3) or the Read Access Token.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'OMDb API key (optional)', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[omdb_key]" value="<?php echo esc_attr( imwbd_opt( 'omdb_key' ) ); ?>" autocomplete="off"><p class="description"><?php esc_html_e( 'Only for the real IMDb rating (omdbapi.com). Without it the TMDB rating is used.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Import language', 'imwbd' ); ?></th><td><input type="text" name="imwbd_options[tmdb_lang]" value="<?php echo esc_attr( imwbd_opt( 'tmdb_lang', 'en-US' ) ); ?>" style="width:90px"> <span class="description"><?php esc_html_e( 'e.g. en-US, bn-BD, hi-IN. Falls back to English if no description.', 'imwbd' ); ?></span></td></tr>
		<tr><th><?php esc_html_e( 'Year in title', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[import_year]" value="1" <?php checked( imwbd_opt( 'import_year', '1' ), '1' ); ?>> <?php esc_html_e( 'Add (year) after imported titles', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Movie title ending', 'imwbd' ); ?></th><td><input type="text" class="large-text" name="imwbd_options[suffix_movie]" value="<?php echo esc_attr( imwbd_title_suffix( 'movies' ) ); ?>"><p class="description"><?php esc_html_e( 'Added after every imported movie title. Leave empty for none.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Series title ending', 'imwbd' ); ?></th><td><input type="text" class="large-text" name="imwbd_options[suffix_tv]" value="<?php echo esc_attr( imwbd_title_suffix( 'tvshows' ) ); ?>"><p class="description"><?php esc_html_e( 'Added after every imported series title. Leave empty for none.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Short link site', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[sh_on]" value="1" <?php checked( imwbd_opt( 'sh_on', '0' ), '1' ); ?>> <?php esc_html_e( 'Send every download button through my shortener first', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Shortener API URL', 'imwbd' ); ?></th><td><input type="text" class="large-text" name="imwbd_options[sh_api]" value="<?php echo esc_attr( imwbd_opt( 'sh_api' ) ); ?>" placeholder="https://yourshortener.com/api?api={key}&url={url}&format=text"><p class="description"><?php esc_html_e( 'Copy the API link from your shortener dashboard. Write {key} where the API key goes and {url} where the long link goes.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Shortener API key', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[sh_key]" value="<?php echo esc_attr( imwbd_opt( 'sh_key' ) ); ?>" autocomplete="off"></td></tr>
		<tr><th><?php esc_html_e( 'Link source URL', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[fj_source]" value="<?php echo esc_attr( imwbd_opt( 'fj_source', 'https://fojik.com/' ) ); ?>"><p class="description"><?php esc_html_e( 'Download links are fetched from this site. Change it here when the domain changes.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Backup source sites', 'imwbd' ); ?></th><td><textarea class="large-text" rows="2" name="imwbd_options[fj_source_more]" placeholder="https://second-site.com/ | ?s={q}"><?php echo esc_textarea( imwbd_opt( 'fj_source_more', '' ) ); ?></textarea><p class="description"><?php esc_html_e( 'Used only when the movie/series is not found (or has no links) on the Link source URL. One site per line or separated by commas, tried in this order. Optional own search URL after a | , e.g. https://second-site.com/ | ?s={q}  (or /search/{q}). Without it the normal ?s= search is used. Add | anime at the end (e.g. https://site.com/ | ?s={q} | anime) to search that site first for anime.', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Search URL (optional)', 'imwbd' ); ?></th><td><input type="text" class="regular-text" name="imwbd_options[fj_search]" value="<?php echo esc_attr( imwbd_opt( 'fj_search' ) ); ?>" placeholder="?s={q}"><p class="description"><?php esc_html_e( 'Only if the source site search is not ?s=name. Use {q} for the movie name, e.g. search/{q}', 'imwbd' ); ?></p></td></tr>
		<tr><th><?php esc_html_e( 'Auto categories', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[auto_cats]" value="1" <?php checked( imwbd_opt( 'auto_cats', '1' ), '1' ); ?>> <?php esc_html_e( 'Put imported movies/series into their category automatically (Superhero, Bollywood Hindi, Hollywood English, Bangla, South Indian, Korean, Anime)', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Auto fetch links', 'imwbd' ); ?></th><td><label><input type="checkbox" name="imwbd_options[fj_auto]" value="1" <?php checked( imwbd_opt( 'fj_auto', '1' ), '1' ); ?>> <?php esc_html_e( 'Fetch links automatically after import and on publish (only if Links box is empty)', 'imwbd' ); ?></label></td></tr>
		<tr><th><?php esc_html_e( 'Screenshots to import', 'imwbd' ); ?></th><td><input type="number" min="0" max="10" name="imwbd_options[shots_count]" value="<?php echo esc_attr( imwbd_opt( 'shots_count', 4 ) ); ?>"></td></tr>
	</table><?php submit_button(); ?></form>
	<p><a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=imwbd-import' ) ); ?>"><?php esc_html_e( 'Go to Import Movies', 'imwbd' ); ?></a></p>
	<hr><h2><?php esc_html_e( 'Demo content', 'imwbd' ); ?></h2>
	<p><?php esc_html_e( 'Adds 22 sample movies and series so you can see the full design right away. You can remove them with one click.', 'imwbd' ); ?></p>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="display:inline"><?php wp_nonce_field( 'imwbd_demo' ); ?><input type="hidden" name="action" value="imwbd_demo"><?php submit_button( __( 'Add demo content', 'imwbd' ), 'secondary', 'submit', false ); ?></form>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="display:inline"><?php wp_nonce_field( 'imwbd_demo' ); ?><input type="hidden" name="action" value="imwbd_demo_delete"><?php submit_button( __( 'Remove demo content', 'imwbd' ), 'delete', 'submit', false ); ?></form>
	</div>
	<?php
}


/* ---------- Demo content (one click, removable) ---------- */
add_action( 'admin_post_imwbd_demo', function () {
	if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'Not allowed' ); }
	check_admin_referer( 'imwbd_demo' );
	$lists = array(
		'movies'  => array( 'Midnight Run', 'Silent Harbor', 'The Last Signal', 'Paper Kingdoms', 'Neon Streets', 'Summer of Ash', 'Iron Valley', 'Blue Horizon', 'Last Train West', 'Golden Hour', 'Shadow Line', 'Wild Current' ),
		'tvshows' => array( 'Northern Lights', 'Dark Tide', 'The Long Road', 'City of Glass', 'Wild Hearts', 'Echo Team', 'Hollow Crown', 'Paper Moon', 'Red Harbor', 'Night Shift' ),
	);
	$quality = array( 'Dual Audio ORG', 'WEB-DL [HD]', 'HD Rip', 'BluRay 1080p', 'Hindi Dubbed' );
	$genres  = array( 'Action', 'Drama', 'Thriller', 'Sci-Fi', 'Comedy', 'Mystery' );
	$cats    = array( 'Dual Audio', 'Hindi Dubbed', 'English (Hollywood)', 'Web Series', 'Anime' );
	$i = 0;
	foreach ( $lists as $type => $titles ) {
		foreach ( $titles as $title ) {
			$i++;
			$id = wp_insert_post( array( 'post_type' => $type, 'post_title' => $title . ' (' . ( 2020 + $i % 7 ) . ')', 'post_status' => 'publish', 'post_content' => 'Sample description. Replace this with your own text.' ) );
			if ( ! $id || is_wp_error( $id ) ) { continue; }
			update_post_meta( $id, '_imwbd_demo', '1' );
			update_post_meta( $id, '_imwbd_quality', $quality[ $i % 5 ] );
			update_post_meta( $id, '_imwbd_rating', number_format( 6 + ( ( $i * 7 ) % 35 ) / 10, 1 ) );
			update_post_meta( $id, '_imwbd_year', (string) ( 2020 + $i % 7 ) );
			update_post_meta( $id, '_imwbd_runtime', (string) ( 90 + $i * 3 ) );
			update_post_meta( $id, '_imwbd_language', 'Hindi, English' );
			update_post_meta( $id, '_imwbd_director', 'Name Surname' );
			update_post_meta( $id, '_imwbd_cast', 'Actor One, Actor Two, Actor Three' );
			if ( $i <= 4 ) { update_post_meta( $id, '_imwbd_slider', '1' ); }
			if ( $i % 3 === 0 ) { update_post_meta( $id, '_imwbd_featured', '1' ); }
			update_post_meta( $id, '_imwbd_links', array(
				array( 'label' => 'Link 1', 'url' => home_url( '/' ), 'quality' => '720p', 'lang' => 'English', 'size' => '' ),
				array( 'label' => 'Link 2', 'url' => home_url( '/' ), 'quality' => '1080p', 'lang' => 'English', 'size' => '' ),
			) );
			wp_set_object_terms( $id, array( $genres[ $i % 6 ], $genres[ ( $i + 2 ) % 6 ] ), 'genres' );
			wp_set_object_terms( $id, array( $cats[ $i % 5 ] ), 'collections' );
		}
	}
	wp_safe_redirect( add_query_arg( 'imwbd_msg', 'demo_added', admin_url( 'admin.php?page=imwbd-options' ) ) );
	exit;
} );
add_action( 'admin_post_imwbd_demo_delete', function () {
	if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'Not allowed' ); }
	check_admin_referer( 'imwbd_demo' );
	$ids = get_posts( array( 'post_type' => array( 'movies', 'tvshows' ), 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => '_imwbd_demo', 'meta_value' => '1' ) );
	foreach ( $ids as $id ) { wp_delete_post( $id, true ); }
	wp_safe_redirect( add_query_arg( 'imwbd_msg', 'demo_removed', admin_url( 'admin.php?page=imwbd-options' ) ) );
	exit;
} );

require_once get_template_directory() . '/inc/menu.php';
require_once get_template_directory() . '/inc/anime.php';
require_once get_template_directory() . '/inc/pwa.php';
require_once get_template_directory() . '/inc/app-page.php';
require_once get_template_directory() . '/inc/app-api.php';
require_once get_template_directory() . '/inc/autocat.php';
require_once get_template_directory() . '/inc/importer.php';
require_once get_template_directory() . '/inc/control-center.php';
require_once get_template_directory() . '/inc/fojik-sync.php';
require_once get_template_directory() . '/inc/source-recent.php';
require_once get_template_directory() . '/inc/shortener.php';
require_once get_template_directory() . '/inc/share-image.php';

/* ---------- Queries: search, A-Z, archive size ---------- */
add_action( 'pre_get_posts', function ( $q ) {
	if ( is_admin() || ! $q->is_main_query() ) { return; }
	if ( $q->is_search() ) { $q->set( 'post_type', array( 'movies', 'tvshows' ) ); }
	if ( $q->is_tax( array( 'collections', 'genres' ) ) ) { $q->set( 'post_type', array( 'movies', 'tvshows' ) ); }
	if ( $q->is_archive() || $q->is_search() ) { $q->set( 'posts_per_page', 20 ); }
	if ( $q->is_post_type_archive() && isset( $_GET['letter'] ) ) {
		$l = strtoupper( substr( sanitize_text_field( wp_unslash( $_GET['letter'] ) ), 0, 1 ) );
		if ( $l === '#' || ctype_alpha( $l ) ) {
			$q->set( 'post_type', array( 'movies', 'tvshows' ) );
			$q->set( 'imwbd_letter', $l );
			$q->set( 'orderby', 'title' );
			$q->set( 'order', 'ASC' );
		}
	}
} );
add_filter( 'posts_where', function ( $where, $q ) {
	$l = $q->get( 'imwbd_letter' );
	if ( $l ) {
		global $wpdb;
		if ( $l === '#' ) { $where .= " AND {$wpdb->posts}.post_title NOT REGEXP '^[A-Za-z]'"; }
		else { $where .= $wpdb->prepare( " AND {$wpdb->posts}.post_title LIKE %s", $wpdb->esc_like( $l ) . '%' ); }
	}
	return $where;
}, 10, 2 );

/* ---------- Category pages: /category/... is also WordPress' own post-category base, which swallowed our Categories and gave 404. ---------- */
add_filter( 'request', function ( $qv ) {
	if ( empty( $qv['category_name'] ) || is_admin() ) { return $qv; }
	$parts = explode( '/', trim( (string) $qv['category_name'], '/' ) );
	$slug  = sanitize_title( end( $parts ) );
	if ( $slug !== '' && ! get_term_by( 'slug', $slug, 'category' ) && get_term_by( 'slug', $slug, 'collections' ) ) {
		unset( $qv['category_name'] );
		$qv['collections'] = $slug;
	}
	return $qv;
} );
/* Refresh permalink rules once per theme version, so updating by plain upload (without re-activating) is enough. */
add_action( 'init', function () {
	$v = wp_get_theme()->get( 'Version' );
	if ( get_option( 'imwbd_rw_ver' ) !== $v ) { flush_rewrite_rules( false ); update_option( 'imwbd_rw_ver', $v ); }
}, 99 );

function imwbd_pagination() {
	$links = paginate_links( array( 'type' => 'array', 'prev_text' => imwbd_icon( 'left', 16 ), 'next_text' => imwbd_icon( 'right', 16 ) ) );
	if ( $links ) { echo '<nav class="pagination">' . implode( '', $links ) . '</nav>'; }
}
