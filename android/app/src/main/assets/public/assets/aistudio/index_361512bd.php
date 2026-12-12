<?php get_header(); ?>
<h2><?php echo esc_html( wp_strip_all_tags( get_the_archive_title() ) ); ?></h2>
<?php if ( have_posts() ) : ?>
	<div class="row"><?php while ( have_posts() ) { the_post(); get_template_part( 'template-parts/card' ); } ?></div>
	<?php imwbd_pagination(); ?>
<?php else : ?>
	<p class="notice"><?php esc_html_e( 'Nothing here yet.', 'imwbd' ); ?></p>
<?php endif;
get_footer();
