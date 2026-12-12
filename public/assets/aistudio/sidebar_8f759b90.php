<aside>
	<?php $mail = imwbd_opt( 'footer_email' ); ?>
	<a class="contact" href="<?php echo $mail ? esc_url( 'mailto:' . $mail ) : '#'; ?>"><?php echo imwbd_icon( 'mail', 20 ); ?> <?php esc_html_e( 'Contact or Report Us', 'imwbd' ); ?></a>
	<div class="wg">
		<h4><?php esc_html_e( 'Latest Updates', 'imwbd' ); ?></h4>
		<?php $u = new WP_Query( array( 'post_type' => array( 'movies', 'tvshows' ), 'posts_per_page' => 6, 'no_found_rows' => true ) );
		while ( $u->have_posts() ) : $u->the_post(); $r = imwbd_meta( 'rating' ); ?>
			<div class="li"><a href="<?php the_permalink(); ?>">
				<div class="t"><?php if ( has_post_thumbnail() ) { the_post_thumbnail( 'imwbd-thumb', array( 'loading' => 'lazy' ) ); } else { echo imwbd_ph(); } ?></div>
				<div><b><?php the_title(); ?></b><span><?php echo imwbd_icon( 'star', 13 ); ?> <?php echo esc_html( $r ? $r : '0' ); ?></span></div>
			</a></div>
		<?php endwhile; wp_reset_postdata(); ?>
	</div>
	<div class="wg">
		<h4><?php esc_html_e( 'Categories', 'imwbd' ); ?></h4>
		<div class="cats"><ul><?php
		/* Same list as the header menu (Movies, Genres, Special Categories); an item that appears twice is shown once. */
		$imwbd_seen = array();
		foreach ( imwbd_menu_sections() as $imwbd_sec ) {
			foreach ( $imwbd_sec['items'] as $imwbd_it ) {
				$imwbd_url = imwbd_menu_url( $imwbd_it, $imwbd_sec['tax'] );
				if ( $imwbd_url === '#' || isset( $imwbd_seen[ $imwbd_url ] ) ) { continue; }
				$imwbd_seen[ $imwbd_url ] = 1;
				echo '<li><a href="' . esc_url( $imwbd_url ) . '">' . esc_html( $imwbd_it ) . '</a></li>';
			}
		}
	?></ul></div>
	</div>
</aside>
