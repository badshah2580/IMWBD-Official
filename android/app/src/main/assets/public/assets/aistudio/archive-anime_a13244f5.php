<?php
get_header();
global $wp_query;
$cur  = isset( $_GET['type'] ) ? sanitize_key( wp_unslash( $_GET['type'] ) ) : '';
$tabs = array( '' => __( 'All', 'imwbd' ), 'series' => __( 'TV Series', 'imwbd' ), 'movies' => __( 'Movies', 'imwbd' ) );
?>
<div class="hd"><h2><?php echo esc_html( imwbd_anime_title() ); ?></h2><span class="cnt"><?php echo (int) $wp_query->found_posts; ?> <?php esc_html_e( 'titles', 'imwbd' ); ?></span></div>
<div class="atabs">
<?php foreach ( $tabs as $k => $label ) { echo '<a href="' . esc_url( imwbd_anime_url( $k ) ) . '" class="' . ( $cur === $k ? 'on' : '' ) . '">' . esc_html( $label ) . '</a>'; } ?>
</div>
<?php if ( have_posts() ) : ?>
	<div class="row"><?php while ( have_posts() ) { the_post(); get_template_part( 'template-parts/card' ); } ?></div>
	<?php imwbd_pagination(); ?>
<?php else : ?>
	<p class="notice"><?php esc_html_e( 'No anime yet. Add the "Anime" genre to a movie or series and it shows up here.', 'imwbd' ); ?></p>
<?php endif;
get_footer();
