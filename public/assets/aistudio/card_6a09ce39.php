<?php $q = imwbd_badge_label( imwbd_meta( 'quality' ) ); $soon = ! array_filter( (array) imwbd_meta( 'links' ), 'is_array' ); if ( $soon ) { $q = __( 'Coming Soon', 'imwbd' ); } $r = imwbd_meta( 'rating' ); $y = imwbd_meta( 'year' ); ?>
<article class="c"><a href="<?php the_permalink(); ?>">
	<div class="p">
		<?php if ( has_post_thumbnail() ) { the_post_thumbnail( 'imwbd-poster', array( 'loading' => 'lazy' ) ); } else { echo imwbd_ph(); } ?>
		<span class="play"><?php echo imwbd_icon( 'play', 22 ); ?></span>
		<?php if ( $q ) : ?><u<?php echo $soon ? ' class="soon"' : ''; ?>><?php echo esc_html( $q ); ?></u><?php endif; ?>
		<?php if ( $r ) : ?><s><?php echo imwbd_icon( 'star', 13 ); ?> <?php echo esc_html( $r ); ?></s><?php endif; ?>
	</div>
	<h3><i class="ti"><?php echo imwbd_icon( get_post_type() === 'tvshows' ? 'tv' : 'film', 15 ); ?></i><span class="tt"><?php the_title(); ?></span></h3>
	<?php if ( $y ) : ?><span><?php echo esc_html( $y ); ?></span><?php endif; ?>
</a></article>
