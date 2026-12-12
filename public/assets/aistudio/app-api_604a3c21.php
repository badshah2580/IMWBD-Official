<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
/**
 * Read-only JSON API for the native Android app:  /wp-json/imwbd/v1/...
 *   /config                    site name, accent colour, sections, latest app version (for in-app update)
 *   /home                      slider, featured, latest movies / series / anime rows
 *   /list                      ?type=all|movies|tvshows|anime &q= &genre= &collection= &year= &sort=latest|rating|title &page= &per_page=
 *   /item/{id}                 full details: plot, cast, screenshots, trailer, player servers, download links, related
 *   /taxonomies                genres and categories with counts
 * Only published titles are returned. Everything here is already public on the website.
 */

function imwbd_api_text( $s ) { return trim( html_entity_decode( wp_strip_all_tags( (string) $s ), ENT_QUOTES, 'UTF-8' ) ); }

function imwbd_api_poster( $id ) {
	$u = get_the_post_thumbnail_url( $id, 'imwbd-poster' );
	if ( ! $u ) { $u = get_the_post_thumbnail_url( $id, 'medium' ); }
	return $u ? $u : '';
}

function imwbd_api_is_anime( $id ) {
	return has_term( 'anime', 'genres', $id ) || has_term( 'anime', 'collections', $id );
}

/** Small record used in every list. */
function imwbd_api_card( $id ) {
	$links = array_values( array_filter( (array) get_post_meta( $id, '_imwbd_links', true ), 'is_array' ) );
	$q     = (string) get_post_meta( $id, '_imwbd_quality', true );
	return array(
		'id'       => (int) $id,
		'type'     => get_post_type( $id ) === 'tvshows' ? 'tvshows' : 'movies',
		'anime'    => imwbd_api_is_anime( $id ),
		'title'    => imwbd_api_text( get_the_title( $id ) ),
		'poster'   => imwbd_api_poster( $id ),
		'year'     => (string) get_post_meta( $id, '_imwbd_year', true ),
		'rating'   => (string) get_post_meta( $id, '_imwbd_rating', true ),
		'quality'  => function_exists( 'imwbd_badge_label' ) ? (string) imwbd_badge_label( $q ) : $q,
		'language' => (string) get_post_meta( $id, '_imwbd_language', true ),
		'soon'     => ! $links,
		'date'     => get_post_time( 'c', true, $id ),
	);
}

function imwbd_api_cards( $ids ) { return array_values( array_map( 'imwbd_api_card', (array) $ids ) ); }

/** Query helper: returns array( ids, total, pages ). */
function imwbd_api_query( $args ) {
	$base = array( 'post_type' => array( 'movies', 'tvshows' ), 'post_status' => 'publish', 'fields' => 'ids', 'ignore_sticky_posts' => true );
	$q    = new WP_Query( array_merge( $base, $args ) );
	return array( 'ids' => $q->posts, 'total' => (int) $q->found_posts, 'pages' => (int) $q->max_num_pages );
}

function imwbd_api_row( $args ) {
	$args['no_found_rows'] = true;
	$r = imwbd_api_query( $args );
	return imwbd_api_cards( $r['ids'] );
}

function imwbd_api_terms( $tax ) {
	$out = array();
	$ts  = get_terms( array( 'taxonomy' => $tax, 'hide_empty' => true ) );
	if ( is_wp_error( $ts ) ) { return $out; }
	foreach ( $ts as $t ) { $out[] = array( 'id' => (int) $t->term_id, 'name' => imwbd_api_text( $t->name ), 'slug' => $t->slug, 'count' => (int) $t->count ); }
	return $out;
}

function imwbd_api_config() {
	$apk = function_exists( 'imwbd_app_apk' ) ? imwbd_app_apk() : '';
	return array(
		'name'    => get_bloginfo( 'name' ),
		'url'     => home_url( '/' ),
		'accent'  => (string) imwbd_opt( 'accent', '#d01c1c' ),
		'anime'   => array( 'title' => function_exists( 'imwbd_anime_title' ) ? imwbd_anime_title() : 'Anime', 'split' => function_exists( 'imwbd_anime_split' ) ? imwbd_anime_split() : false ),
		'app'     => array(
			'version'       => (string) imwbd_opt( 'app_ver', '1.0.0' ),
			'updated'       => (string) imwbd_opt( 'app_updated', '' ),
			'download_page' => function_exists( 'imwbd_app_url' ) ? imwbd_app_url() : '',
			'apk'           => $apk ? ( function_exists( 'imwbd_app_dl_url' ) ? imwbd_app_dl_url() : $apk ) : '',
		),
		'telegram' => (string) imwbd_opt( 'app_telegram', '' ),
		'facebook' => (string) imwbd_opt( 'app_facebook', '' ),
	);
}

function imwbd_api_home() {
	$split  = function_exists( 'imwbd_anime_split' ) && imwbd_anime_split() && function_exists( 'imwbd_no_anime_tax_query' );
	$noanim = $split ? array( 'tax_query' => array( imwbd_no_anime_tax_query() ) ) : array();
	$n      = 12;
	$flag   = function ( $key, $count ) { return array( 'posts_per_page' => $count, 'meta_key' => '_imwbd_' . $key, 'meta_value' => '1' ); };
	$out    = array(
		'slider'   => imwbd_api_row( $flag( 'slider', max( 1, (int) imwbd_opt( 'slider_count', 6 ) ) ) ),
		'featured' => imwbd_api_row( $flag( 'featured', max( 1, (int) imwbd_opt( 'featured_count', 10 ) ) ) ),
		'movies'   => imwbd_api_row( array_merge( array( 'post_type' => 'movies', 'posts_per_page' => $n ), $noanim ) ),
		'series'   => imwbd_api_row( array_merge( array( 'post_type' => 'tvshows', 'posts_per_page' => $n ), $noanim ) ),
	);
	if ( function_exists( 'imwbd_anime_tax_query' ) ) {
		$out['anime'] = imwbd_api_row( array( 'posts_per_page' => $n, 'tax_query' => array( imwbd_anime_tax_query() ) ) );
	}
	// slider images: wide backdrop when set
	foreach ( $out['slider'] as $i => $c ) { $out['slider'][ $i ]['backdrop'] = (string) get_post_meta( $c['id'], '_imwbd_backdrop', true ); }
	return $out;
}

function imwbd_api_list( WP_REST_Request $r ) {
	$type = (string) $r->get_param( 'type' );
	$per  = max( 1, min( 40, (int) ( $r->get_param( 'per_page' ) ?: 24 ) ) );
	$page = max( 1, (int) $r->get_param( 'page' ) );
	$args = array( 'posts_per_page' => $per, 'paged' => $page );
	$tax  = array();
	if ( $type === 'movies' || $type === 'tvshows' ) {
		$args['post_type'] = $type;
		if ( function_exists( 'imwbd_anime_split' ) && imwbd_anime_split() && function_exists( 'imwbd_no_anime_tax_query' ) ) { $tax[] = imwbd_no_anime_tax_query(); }
	} elseif ( $type === 'anime' && function_exists( 'imwbd_anime_tax_query' ) ) {
		$tax[] = imwbd_anime_tax_query();
	}
	foreach ( array( 'genre' => 'genres', 'collection' => 'collections' ) as $param => $taxonomy ) {
		$v = sanitize_title( (string) $r->get_param( $param ) );
		if ( $v !== '' ) { $tax[] = array( 'taxonomy' => $taxonomy, 'field' => 'slug', 'terms' => array( $v ) ); }
	}
	if ( $tax ) { $args['tax_query'] = array_merge( array( 'relation' => 'AND' ), $tax ); }
	$s = trim( (string) $r->get_param( 'q' ) );
	if ( $s !== '' ) { $args['s'] = mb_substr( $s, 0, 80 ); }
	$y = preg_replace( '/\D/', '', (string) $r->get_param( 'year' ) );
	if ( strlen( $y ) === 4 ) { $args['meta_query'] = array( array( 'key' => '_imwbd_year', 'value' => $y ) ); }
	$sort = (string) $r->get_param( 'sort' );
	if ( $sort === 'rating' ) { $args['meta_key'] = '_imwbd_rating'; $args['orderby'] = 'meta_value_num'; $args['order'] = 'DESC'; }
	elseif ( $sort === 'title' ) { $args['orderby'] = 'title'; $args['order'] = 'ASC'; }
	else { $args['orderby'] = 'date'; $args['order'] = 'DESC'; }
	$res = imwbd_api_query( $args );
	return array( 'page' => $page, 'pages' => $res['pages'], 'total' => $res['total'], 'items' => imwbd_api_cards( $res['ids'] ) );
}

function imwbd_api_item( WP_REST_Request $r ) {
	$id = (int) $r['id'];
	$p  = get_post( $id );
	if ( ! $p || $p->post_status !== 'publish' || ! in_array( $p->post_type, array( 'movies', 'tvshows' ), true ) ) {
		return new WP_Error( 'imwbd_not_found', 'Not found', array( 'status' => 404 ) );
	}
	$m     = function ( $k ) use ( $id ) { return (string) get_post_meta( $id, '_imwbd_' . $k, true ); };
	$links = array_values( array_filter( (array) get_post_meta( $id, '_imwbd_links', true ), 'is_array' ) );
	if ( function_exists( 'imwbd_sort_links' ) ) { $links = imwbd_sort_links( $links ); }
	$links = array_map( function ( $l ) {
		return array( 'label' => (string) ( $l['label'] ?? '' ), 'url' => (string) ( $l['url'] ?? '' ), 'quality' => (string) ( $l['quality'] ?? '' ), 'lang' => (string) ( $l['lang'] ?? '' ), 'size' => (string) ( $l['size'] ?? '' ) );
	}, $links );
	$links = array_values( array_filter( $links, function ( $l ) { return $l['url'] !== ''; } ) );
	$servers = array();
	foreach ( (array) get_post_meta( $id, '_imwbd_servers', true ) as $s ) {
		if ( is_array( $s ) && ! empty( $s['url'] ) ) { $servers[] = array( 'name' => (string) ( $s['name'] ?? '' ), 'url' => function_exists( 'imwbd_embed_url' ) ? imwbd_embed_url( $s['url'] ) : $s['url'] ); }
	}
	$people = array();
	foreach ( (array) get_post_meta( $id, '_imwbd_people', true ) as $pe ) {
		if ( is_array( $pe ) && ! empty( $pe['name'] ) ) { $people[] = array( 'name' => (string) $pe['name'], 'role' => (string) ( $pe['role'] ?? '' ), 'photo' => (string) ( $pe['url'] ?? '' ), 'group' => strtolower( (string) ( $pe['grp'] ?? '' ) ) === 'director' ? 'director' : 'cast' ); }
	}
	$shots = array_values( array_filter( array_map( 'trim', preg_split( '/\r\n|\r|\n/', $m( 'shots' ) ) ) ) );
	$trailer = $m( 'trailer' );
	$names = function ( $tax ) use ( $id ) {
		$t = wp_get_post_terms( $id, $tax );
		return is_wp_error( $t ) ? array() : array_map( function ( $x ) { return array( 'name' => imwbd_api_text( $x->name ), 'slug' => $x->slug ); }, $t );
	};
	$genres = $names( 'genres' );
	$rel_ids = array();
	if ( $genres ) {
		$rel = imwbd_api_query( array( 'posts_per_page' => 12, 'post__not_in' => array( $id ), 'no_found_rows' => true, 'orderby' => 'rand', 'tax_query' => array( array( 'taxonomy' => 'genres', 'field' => 'slug', 'terms' => wp_list_pluck( $genres, 'slug' ) ) ) ) );
		$rel_ids = $rel['ids'];
	}
	return array_merge( imwbd_api_card( $id ), array(
		'plot'          => imwbd_api_text( $p->post_content ),
		'original'      => $m( 'original' ),
		'runtime'       => $m( 'runtime' ),
		'director'      => $m( 'director' ),
		'cast'          => $m( 'cast' ),
		'genres'        => $genres,
		'categories'    => $names( 'collections' ),
		'backdrop'      => $m( 'backdrop' ),
		'screenshots'   => $shots,
		'trailer'       => $trailer,
		'trailer_embed' => $trailer && function_exists( 'imwbd_embed_url' ) ? imwbd_embed_url( $trailer ) : $trailer,
		'people'        => $people,
		'servers'       => $servers,
		'links'         => $links,
		'web_url'       => get_permalink( $id ),
		'related'       => imwbd_api_cards( $rel_ids ),
	) );
}

add_action( 'rest_api_init', function () {
	$ns = 'imwbd/v1';
	$ro = array( 'methods' => 'GET', 'permission_callback' => '__return_true' );
	register_rest_route( $ns, '/config', array_merge( $ro, array( 'callback' => 'imwbd_api_config' ) ) );
	register_rest_route( $ns, '/home', array_merge( $ro, array( 'callback' => 'imwbd_api_home' ) ) );
	register_rest_route( $ns, '/list', array_merge( $ro, array( 'callback' => 'imwbd_api_list' ) ) );
	register_rest_route( $ns, '/item/(?P<id>\d+)', array_merge( $ro, array( 'callback' => 'imwbd_api_item' ) ) );
	register_rest_route( $ns, '/taxonomies', array_merge( $ro, array( 'callback' => function () { return array( 'genres' => imwbd_api_terms( 'genres' ), 'categories' => imwbd_api_terms( 'collections' ) ); } ) ) );
} );

/* Short public cache for the app's GET calls (browsers and CDNs), never for logged-in requests. */
add_filter( 'rest_post_dispatch', function ( $res, $server, $req ) {
	if ( $res instanceof WP_REST_Response && strpos( (string) $req->get_route(), '/imwbd/v1/' ) === 0 && $req->get_method() === 'GET' && ! is_user_logged_in() && ! $res->is_error() ) {
		$res->header( 'Cache-Control', 'public, max-age=60' );
	}
	return $res;
}, 10, 3 );
