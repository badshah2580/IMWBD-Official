<?php get_header(); ?>
<h2><?php printf( esc_html__( 'Results for: %s', 'imwbd' ), esc_html( get_search_query() ) ); ?></h2>
<?php if ( have_posts() ) : ?>
	<div class="row"><?php while ( have_posts() ) { the_post(); get_template_part( 'template-parts/card' ); } ?></div>
	<?php imwbd_pagination(); ?>
<?php else : ?>
	<p class="notice"><?php esc_html_e( 'No results found.', 'imwbd' ); ?></p>
<?php endif;
get_footer();
