<?php get_header();
$types = array( 'movies', 'tvshows' );

/* Slider */
$n = (int) imwbd_opt( 'slider_count', 6 );
$s = new WP_Query( array( 'post_type' => $types, 'posts_per_page' => $n, 'meta_key' => '_imwbd_slider', 'meta_value' => '1', 'no_found_rows' => true ) );
if ( ! $s->have_posts() ) { $s = new WP_Query( array( 'post_type' => $types, 'posts_per_page' => $n, 'no_found_rows' => true ) ); }
if ( $s->have_posts() ) : ?>
	<div class="hero-slider">
		<div class="slides">
		<?php while ( $s->have_posts() ) : $s->the_post();
			$bd = imwbd_meta( 'backdrop' ); $y = imwbd_meta( 'year' ); ?>
			<div class="slide"><a href="<?php the_permalink(); ?>">
				<?php if ( $bd ) { echo '<img src="' . esc_url( $bd ) . '" alt="" loading="lazy">'; } elseif ( has_post_thumbnail() ) { the_post_thumbnail( 'large', array( 'loading' => 'lazy' ) ); } else { echo imwbd_ph(); } ?>
				<em><?php echo get_post_type() === 'tvshows' ? esc_html__( 'SERIES', 'imwbd' ) : esc_html__( 'MOVIE', 'imwbd' ); ?></em>
				<div class="cap"><b><?php the_title(); ?></b><?php if ( $y ) : ?><span><?php echo imwbd_icon( 'calendar', 13 ); ?> <?php echo esc_html( $y ); ?></span><?php endif; ?></div>
				<span class="go"><?php echo imwbd_icon( 'play', 20 ); ?></span>
			</a></div>
		<?php endwhile; wp_reset_postdata(); ?>
		</div>
		<button class="sl-btn sl-prev" aria-label="<?php esc_attr_e( 'Previous', 'imwbd' ); ?>"><?php echo imwbd_icon( 'left', 20 ); ?></button>
		<button class="sl-btn sl-next" aria-label="<?php esc_attr_e( 'Next', 'imwbd' ); ?>"><?php echo imwbd_icon( 'right', 20 ); ?></button>
		<div class="dots"></div>
	</div>
<?php endif;

/* Featured */
$f = new WP_Query( array( 'post_type' => $types, 'posts_per_page' => (int) imwbd_opt( 'featured_count', 10 ), 'meta_key' => '_imwbd_featured', 'meta_value' => '1', 'no_found_rows' => true ) );
if ( $f->have_posts() ) : ?>
	<div class="hd"><h2><?php esc_html_e( 'Featured', 'imwbd' ); ?></h2>
		<div class="cbtns">
			<button type="button" class="car-btn" data-dir="-1" aria-label="<?php esc_attr_e( 'Previous', 'imwbd' ); ?>"><?php echo imwbd_icon( 'left', 18 ); ?></button>
			<button type="button" class="car-btn" data-dir="1" aria-label="<?php esc_attr_e( 'Next', 'imwbd' ); ?>"><?php echo imwbd_icon( 'right', 18 ); ?></button>
		</div>
	</div>
	<div class="row car"><?php while ( $f->have_posts() ) { $f->the_post(); get_template_part( 'template-parts/card' ); } wp_reset_postdata(); ?></div>
<?php endif;

/* Latest rows */
foreach ( array( array( 'movies', imwbd_opt( 'movies_title', 'Latest Movies' ), 'movies' ), array( 'tvshows', imwbd_opt( 'series_title', 'TV & Web Series' ), 'series' ) ) as $b ) :
	if ( imwbd_opt( $b[2] . '_home', '1' ) !== '1' ) { continue; }
	$rc = imwbd_row_counts( $b[2] );
	$q = new WP_Query( array( 'post_type' => $b[0], 'posts_per_page' => max( $rc[0], $rc[1] ), 'no_found_rows' => true ) + ( imwbd_anime_split() ? array( 'tax_query' => imwbd_no_anime_tax_query() ) : array() ) );
	if ( ! $q->have_posts() ) { continue; } ?>
	<div class="hd"><h2><?php echo esc_html( $b[1] ); ?></h2><a href="<?php echo esc_url( get_post_type_archive_link( $b[0] ) ); ?>"><?php esc_html_e( 'SEE ALL', 'imwbd' ); ?> <?php echo imwbd_icon( 'right', 12 ); ?></a></div>
	<div class="row" id="row-<?php echo esc_attr( $b[2] ); ?>"><?php while ( $q->have_posts() ) { $q->the_post(); get_template_part( 'template-parts/card' ); } wp_reset_postdata(); ?></div>
	<?php echo imwbd_row_css( 'row-' . $b[2], $rc[0], $rc[1] ); // phpcs:ignore ?>
<?php endforeach;

/* Latest Anime (series + movies) */
$an = ( imwbd_opt( 'anime_home', '1' ) === '1' ) ? new WP_Query( array( 'post_type' => $types, 'posts_per_page' => max( imwbd_row_counts( 'anime' ) ), 'no_found_rows' => true, 'tax_query' => imwbd_anime_tax_query() ) ) : null;
if ( $an && $an->have_posts() ) : ?>
	<div class="hd"><h2><?php echo esc_html( imwbd_anime_title() ); ?></h2><a href="<?php echo esc_url( imwbd_anime_url() ); ?>"><?php esc_html_e( 'SEE ALL', 'imwbd' ); ?> <?php echo imwbd_icon( 'right', 12 ); ?></a></div>
	<div class="row" id="row-anime"><?php while ( $an->have_posts() ) { $an->the_post(); get_template_part( 'template-parts/card' ); } wp_reset_postdata(); ?></div>
	<?php $arc = imwbd_row_counts( 'anime' ); echo imwbd_row_css( 'row-anime', $arc[0], $arc[1] ); // phpcs:ignore ?>
<?php endif;
get_footer();
