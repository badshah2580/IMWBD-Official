<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<div class="box">
<header><div class="w">
	<a class="logo" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo has_custom_logo() ? wp_get_attachment_image( get_theme_mod( 'custom_logo' ), 'full', false, array( 'style' => 'height:36px;width:auto' ) ) : esc_html( get_bloginfo( 'name' ) ); ?></a>
	<button class="menu-toggle" aria-label="Menu"><?php echo imwbd_icon( 'menu', 24 ); ?></button>
	<nav>
		<ul class="dd-menu">
		<?php foreach ( imwbd_menu_sections() as $imwbd_i => $imwbd_sec ) : ?>
			<li class="dd"><a href="#" aria-haspopup="true"><?php echo esc_html( $imwbd_sec['title'] ); ?></a>
				<ul class="sub c<?php echo (int) $imwbd_sec['cols']; ?>">
				<?php foreach ( $imwbd_sec['items'] as $imwbd_it ) { echo '<li><a href="' . esc_url( imwbd_menu_url( $imwbd_it, $imwbd_sec['tax'] ) ) . '">' . esc_html( $imwbd_it ) . '</a></li>'; } ?>
				</ul>
			</li>
			<?php if ( $imwbd_i === 0 && imwbd_opt( 'anime_menu', '1' ) === '1' ) { echo '<li class="dd lnk' . ( imwbd_is_anime_page() ? ' cur' : '' ) . '"><a href="' . esc_url( imwbd_anime_url() ) . '">' . esc_html( imwbd_anime_title() ) . '</a></li>'; } ?>
			<?php if ( $imwbd_i === 0 && imwbd_app_menu_show() ) { echo '<li class="dd lnk' . ( imwbd_is_app_page() ? ' cur' : '' ) . '"><a href="' . esc_url( imwbd_app_url() ) . '">' . esc_html__( 'App', 'imwbd' ) . '</a></li>'; } ?>
		<?php endforeach; ?>
		</ul>
	</nav>
	<button class="search-toggle" aria-label="<?php esc_attr_e( 'Search', 'imwbd' ); ?>"><?php echo imwbd_icon( 'search', 22 ); ?></button>
	<?php get_search_form(); ?>
	<div class="mnav" id="mnav">
		<?php foreach ( imwbd_menu_sections() as $imwbd_i => $imwbd_sec ) : ?>
			<div class="ms"><h5><?php echo esc_html( $imwbd_sec['title'] ); ?></h5><ul class="mm">
			<?php foreach ( $imwbd_sec['items'] as $imwbd_it ) { echo '<li><a href="' . esc_url( imwbd_menu_url( $imwbd_it, $imwbd_sec['tax'] ) ) . '">' . esc_html( $imwbd_it ) . '</a></li>'; } ?>
			</ul></div>
			<?php if ( $imwbd_i === 0 && imwbd_opt( 'anime_menu', '1' ) === '1' ) { echo '<div class="ms"><h5><a href="' . esc_url( imwbd_anime_url() ) . '">' . esc_html( imwbd_anime_title() ) . '</a></h5></div>'; } ?>
			<?php if ( $imwbd_i === 0 && imwbd_app_menu_show() ) { echo '<div class="ms"><h5><a href="' . esc_url( imwbd_app_url() ) . '">' . esc_html__( 'App', 'imwbd' ) . '</a></h5></div>'; } ?>
		<?php endforeach; ?>
	</div>
</div></header>
<?php if ( imwbd_opt( 'show_az', '1' ) === '1' ) : ?>
<div class="az"><div class="w">
	<?php foreach ( str_split( '#ABCDEFGHIJKLMNOPQRSTUVWXYZ' ) as $c ) {
		printf( '<a href="%s">%s</a>', esc_url( add_query_arg( 'letter', rawurlencode( $c ), get_post_type_archive_link( 'movies' ) ) ), esc_html( $c ) );
	} ?>
</div></div>
<?php endif; ?>
<?php $imwbd_side = imwbd_opt( 'show_sidebar', '1' ) === '1'; ?>
<div class="w lay<?php echo $imwbd_side ? '' : ' lay1'; ?>"><main>
