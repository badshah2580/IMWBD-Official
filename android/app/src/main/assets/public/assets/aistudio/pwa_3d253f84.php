<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * PWA: web app manifest, service worker, offline page, app icons and the "Add to Home Screen" banner.
 * URLs (pretty permalinks): /manifest.webmanifest, /imwbd-sw.js, /imwbd-offline/, /imwbd-icon-192.png. Plain permalinks use ?imwbd_pwa=...
 */

function imwbd_pwa_on() { return imwbd_opt( 'pwa_on', '1' ) === '1'; }

function imwbd_pwa_name() {
	$n = trim( (string) imwbd_opt( 'pwa_name', '' ) );
	return $n !== '' ? $n : get_bloginfo( 'name' );
}
function imwbd_pwa_short() {
	$n = trim( (string) imwbd_opt( 'pwa_short', '' ) );
	return $n !== '' ? $n : mb_substr( get_bloginfo( 'name' ), 0, 12 );
}

function imwbd_pwa_url( $what ) {
	if ( get_option( 'permalink_structure' ) ) {
		$map = array( 'sw' => 'imwbd-sw.js', 'manifest' => 'manifest.webmanifest', 'offline' => 'imwbd-offline/' );
		return home_url( '/' . $map[ $what ] );
	}
	return add_query_arg( 'imwbd_pwa', $what, home_url( '/' ) );
}
function imwbd_pwa_icon_ver() {
	$sid = ( function_exists( 'has_site_icon' ) && has_site_icon() ) ? (int) get_option( 'site_icon' ) : 0;
	if ( $sid ) { $f = get_attached_file( $sid ); return $sid . '-' . ( $f && file_exists( $f ) ? filemtime( $f ) : 0 ); }
	return 'g' . substr( md5( (string) imwbd_opt( 'accent', '#d01c1c' ) ), 0, 6 );
}
function imwbd_pwa_icon_url( $size ) { // 192, 512 or 'maskable'; always our own endpoint so the file really is a PNG of the right size
	$u = get_option( 'permalink_structure' ) ? home_url( '/imwbd-icon-' . $size . '.png' ) : add_query_arg( array( 'imwbd_pwa' => 'icon', 'imwbd_icon' => $size ), home_url( '/' ) );
	return add_query_arg( 'v', imwbd_pwa_icon_ver(), $u );
}
function imwbd_pwa_gd() { return function_exists( 'imagecreatetruecolor' ) && function_exists( 'imagepng' ) && function_exists( 'imagecreatefromstring' ); }
/** Path of a ready PNG icon ('192', '512' or 'maskable'): made from the Site Icon, else drawn in the accent colour, cached in uploads/imwbd-pwa. */
function imwbd_pwa_icon_file( $key ) {
	$size = $key === '192' ? 192 : 512;
	$mask = $key === 'maskable';
	$up   = wp_upload_dir();
	$dir  = trailingslashit( $up['basedir'] ) . 'imwbd-pwa/';
	$out  = $dir . $key . '-' . imwbd_pwa_icon_ver() . '.png';
	if ( file_exists( $out ) ) { return $out; }
	wp_mkdir_p( $dir );
	$sid = ( function_exists( 'has_site_icon' ) && has_site_icon() ) ? (int) get_option( 'site_icon' ) : 0;
	$src = $sid ? get_attached_file( $sid ) : '';
	if ( $src && file_exists( $src ) ) { // 1) from the Site Icon, converted to a square PNG
		$ed = wp_get_image_editor( $src );
		if ( ! is_wp_error( $ed ) ) {
			$inner = $mask ? (int) round( $size * 0.64 ) : $size;
			$ed->resize( $inner, $inner, true );
			$sv = $ed->save( $dir . 'tmp-' . wp_generate_password( 8, false ) . '.png', 'image/png' );
			if ( ! is_wp_error( $sv ) && ! empty( $sv['path'] ) && file_exists( $sv['path'] ) ) {
				if ( ! $mask ) { @rename( $sv['path'], $out ); if ( file_exists( $out ) ) { return $out; } }
				elseif ( imwbd_pwa_gd() ) {
					$im = imagecreatefromstring( (string) file_get_contents( $sv['path'] ) );
					$cv = imagecreatetruecolor( $size, $size );
					imagefill( $cv, 0, 0, imagecolorallocate( $cv, 14, 18, 21 ) );
					$off = (int) ( ( $size - imagesx( $im ) ) / 2 );
					imagecopy( $cv, $im, $off, $off, 0, 0, imagesx( $im ), imagesy( $im ) );
					imagepng( $cv, $out );
					@unlink( $sv['path'] );
					if ( file_exists( $out ) ) { return $out; }
				}
				@unlink( $sv['path'] );
			}
		}
	}
	if ( imwbd_pwa_gd() ) { // 2) a play icon in the accent colour
		$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
		$hex    = ltrim( $accent ? $accent : '#d01c1c', '#' );
		if ( strlen( $hex ) === 3 ) { $hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2]; }
		$S  = $size * 3;
		$im = imagecreatetruecolor( $S, $S );
		$bg = imagecolorallocate( $im, 14, 18, 21 );
		$ac = imagecolorallocate( $im, hexdec( substr( $hex, 0, 2 ) ), hexdec( substr( $hex, 2, 2 ) ), hexdec( substr( $hex, 4, 2 ) ) );
		$wh = imagecolorallocate( $im, 255, 255, 255 );
		imagefilledrectangle( $im, 0, 0, $S, $S, $bg );
		$R = (int) ( $S * ( $mask ? 0.30 : 0.38 ) );
		$c = (int) ( $S / 2 );
		imagefilledellipse( $im, $c, $c, $R * 2, $R * 2, $ac );
		imagefilledellipse( $im, $c, $c, (int) ( $R * 1.68 ), (int) ( $R * 1.68 ), $bg );
		imagefilledpolygon( $im, array( (int) ( $c - $R * 0.26 ), (int) ( $c - $R * 0.42 ), (int) ( $c - $R * 0.26 ), (int) ( $c + $R * 0.42 ), (int) ( $c + $R * 0.5 ), $c ), 3, $wh );
		$o = imagecreatetruecolor( $size, $size );
		imagecopyresampled( $o, $im, 0, 0, 0, 0, $size, $size, $S, $S );
		imagepng( $o, $out );
		if ( file_exists( $out ) ) { return $out; }
	}
	if ( ! $mask ) { $f = get_template_directory() . '/assets/pwa-' . $size . '.png'; return file_exists( $f ) ? $f : ''; } // 3) bundled picture
	return '';
}

add_filter( 'query_vars', function ( $v ) { $v[] = 'imwbd_pwa'; $v[] = 'imwbd_icon'; return $v; } );

add_action( 'init', function () {
	add_rewrite_rule( '^imwbd-sw\.js$', 'index.php?imwbd_pwa=sw', 'top' );
	add_rewrite_rule( '^manifest\.webmanifest$', 'index.php?imwbd_pwa=manifest', 'top' );
	add_rewrite_rule( '^imwbd-offline/?$', 'index.php?imwbd_pwa=offline', 'top' );
	add_rewrite_rule( '^imwbd-icon-(192|512|maskable)\.png$', 'index.php?imwbd_pwa=icon&imwbd_icon=$matches[1]', 'top' );
} );

/* Only pages for logged-out visitors may be kept for offline use; the service worker checks this header. */
add_action( 'send_headers', function () {
	if ( ! is_admin() && ! is_user_logged_in() ) { header( 'X-Imwbd-Cache: 1' ); }
} );

/* ---------- head tags ---------- */
add_action( 'wp_head', function () {
	if ( ! imwbd_pwa_on() ) { return; }
	echo '<link rel="manifest" href="' . esc_url( imwbd_pwa_url( 'manifest' ) ) . '">' . "\n";
	echo '<link rel="apple-touch-icon" href="' . esc_url( imwbd_pwa_icon_url( 192 ) ) . '">' . "\n";
	echo '<meta name="mobile-web-app-capable" content="yes">' . "\n";
	echo '<meta name="apple-mobile-web-app-capable" content="yes">' . "\n";
	echo '<meta name="apple-mobile-web-app-title" content="' . esc_attr( imwbd_pwa_short() ) . '">' . "\n";
	echo '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' . "\n";
	// Register the service worker at once (not after page load) and keep speed plugins from delaying this tiny script.
	$scope = trailingslashit( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ) );
	echo '<script data-cfasync="false" data-no-optimize="1" data-no-defer="1" data-no-minify="1" data-noptimize="1" nowprocket>if("serviceWorker" in navigator){navigator.serviceWorker.register(' . wp_json_encode( imwbd_pwa_url( 'sw' ) ) . ',{scope:' . wp_json_encode( $scope === '' ? '/' : $scope ) . '}).catch(function(){});}</script>' . "\n";
}, 5 );

/* ---------- script + banner text ---------- */
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_script( 'imwbd-pwa', get_template_directory_uri() . '/assets/pwa.js', array(), IMWBD_VER, true );
	$scope = trailingslashit( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ) );
	wp_localize_script( 'imwbd-pwa', 'imwbdPWA', array(
		'on'     => imwbd_pwa_on(),
		'banner' => imwbd_pwa_on() && imwbd_opt( 'pwa_banner', '1' ) === '1',
		'sw'     => imwbd_pwa_url( 'sw' ),
		'scope'  => $scope === '' ? '/' : $scope,
		'icon'   => imwbd_pwa_icon_url( 192 ),
		'name'   => imwbd_pwa_short(),
		't'      => array(
			'title'   => __( 'Add to Home Screen for faster experience', 'imwbd' ),
			'install' => __( 'Install', 'imwbd' ),
			'later'   => __( 'Not now', 'imwbd' ),
			'ios'     => __( 'Tap the Share button, then "Add to Home Screen".', 'imwbd' ),
			'ok'      => __( 'Got it', 'imwbd' ),
		),
	) );
} );

/* ---------- endpoints ---------- */
add_action( 'template_redirect', function () {
	$what = get_query_var( 'imwbd_pwa' );
	if ( ! $what ) { return; }
	nocache_headers();
	status_header( 200 );

	if ( $what === 'sw' ) {
		header( 'Content-Type: application/javascript; charset=utf-8' );
		header( 'Cache-Control: no-cache, max-age=0' );
		if ( ! imwbd_pwa_on() ) { // switched off: the old worker removes itself
			echo "self.addEventListener('install',function(){self.skipWaiting()});self.addEventListener('activate',function(e){e.waitUntil(self.registration.unregister())});";
			exit;
		}
		$js = (string) file_get_contents( get_template_directory() . '/assets/sw.js' );
		echo str_replace( array( '__VER__', '__OFFLINE__' ), array( IMWBD_VER, wp_json_encode( imwbd_pwa_url( 'offline' ) ) ), $js ); // phpcs:ignore
		exit;
	}

	if ( $what === 'manifest' ) {
		header( 'Content-Type: application/manifest+json; charset=utf-8' );
		$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
		$icons  = array(
			array( 'src' => imwbd_pwa_icon_url( 192 ), 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any' ),
			array( 'src' => imwbd_pwa_icon_url( 512 ), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any' ),
		);
		if ( imwbd_pwa_gd() ) { $icons[] = array( 'src' => imwbd_pwa_icon_url( 'maskable' ), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable' ); }
		$shots = get_template_directory_uri() . '/assets/';
		$sc = array();
		foreach ( array( array( __( 'Movies', 'imwbd' ), get_post_type_archive_link( 'movies' ) ), array( __( 'TV Series', 'imwbd' ), get_post_type_archive_link( 'tvshows' ) ), array( imwbd_anime_title(), imwbd_anime_url() ) ) as $s ) {
			if ( $s[1] ) { $sc[] = array( 'name' => $s[0], 'url' => $s[1] ); }
		}
		echo wp_json_encode( array(
			'id'               => home_url( '/' ),
			'name'             => imwbd_pwa_name(),
			'short_name'       => imwbd_pwa_short(),
			'description'      => get_bloginfo( 'description' ) !== '' ? get_bloginfo( 'description' ) : 'Movies, TV series and anime in Dual Audio, Hindi, Bangla and English. 480p, 720p and 1080p.',
			'start_url'        => add_query_arg( 'source', 'pwa', home_url( '/' ) ),
			'scope'            => home_url( '/' ),
			'display'          => 'standalone',
			'background_color' => '#0e1215',
			'theme_color'      => $accent ? $accent : '#0e1215',
			'lang'             => str_replace( '_', '-', get_locale() ),
			'dir'              => 'ltr',
			'orientation'      => 'any',
			'display_override' => array( 'standalone', 'minimal-ui' ),
			'categories'       => array( 'entertainment', 'movies', 'video' ),
			'icons'            => $icons,
			'screenshots'      => array(
				array( 'src' => $shots . 'pwa-shot-wide.jpg', 'sizes' => '1280x720', 'type' => 'image/jpeg', 'form_factor' => 'wide', 'label' => 'Movies, series and anime' ),
				array( 'src' => $shots . 'pwa-shot-narrow.jpg', 'sizes' => '1080x1350', 'type' => 'image/jpeg', 'form_factor' => 'narrow', 'label' => 'Movies, series and anime' ),
			),
			'shortcuts'        => $sc,
		), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
		exit;
	}

	if ( $what === 'offline' ) {
		header( 'Content-Type: text/html; charset=utf-8' );
		$accent = sanitize_hex_color( imwbd_opt( 'accent', '#d01c1c' ) );
		$accent = $accent ? $accent : '#d01c1c';
		echo '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' . esc_html( imwbd_pwa_name() ) . '</title>';
		echo '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0e1215;color:#e9edf0;font-family:system-ui,sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:0 0 8px}p{color:#8b959d;margin:0 0 20px}a,button{background:' . esc_attr( $accent ) . ';color:#fff;border:0;border-radius:10px;padding:12px 24px;font-size:16px;font-weight:600;text-decoration:none;cursor:pointer}</style></head><body><div><h1>' . esc_html__( 'You are offline', 'imwbd' ) . '</h1><p>' . esc_html__( 'Check your internet connection and try again.', 'imwbd' ) . '</p><button onclick="location.reload()">' . esc_html__( 'Try again', 'imwbd' ) . '</button></div></body></html>';
		exit;
	}

	if ( $what === 'icon' ) {
		$k = (string) get_query_var( 'imwbd_icon' );
		$f = imwbd_pwa_icon_file( in_array( $k, array( '192', '512', 'maskable' ), true ) ? $k : '512' );
		if ( $f && file_exists( $f ) ) { header( 'Content-Type: image/png' ); header( 'Cache-Control: public, max-age=604800' ); readfile( $f ); }
		else { status_header( 404 ); }
		exit;
	}
}, 1 );
