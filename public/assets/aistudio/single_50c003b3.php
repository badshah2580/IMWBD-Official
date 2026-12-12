<?php
$id      = get_the_ID();
$servers = array_filter( (array) imwbd_meta( 'servers' ), 'is_array' );
$is_series = ( get_post_type() === 'tvshows' );
$links   = imwbd_sort_links( imwbd_meta( 'links' ), $is_series );
$q_groups = array();
foreach ( $links as $l0 ) { $q_groups[ imwbd_q_rank( $l0 ) ] = 1; }
$grouped = $is_series && count( $q_groups ) > 1;
$prev_q  = null;
$shots   = array_filter( array_map( 'trim', explode( "\n", (string) imwbd_meta( 'shots' ) ) ) );
$trailer = imwbd_meta( 'trailer' );
$cast    = imwbd_meta( 'cast' );
$people  = array_filter( (array) imwbd_meta( 'people' ), 'is_array' );
$pgroups = array();
foreach ( $people as $pp ) {
	if ( empty( $pp['name'] ) ) { continue; }
	$g = ( isset( $pp['grp'] ) && preg_match( '/^(dir|cre)/i', $pp['grp'] ) ) ? 'dir' : 'cast';
	$pgroups[ $g ][] = $pp;
}
$rating  = imwbd_meta( 'rating' );
$year    = imwbd_meta( 'year' );
$runtime = imwbd_meta( 'runtime' );
$lang    = imwbd_meta( 'language' );
$info    = array(
	__( 'Original title', 'imwbd' ) => imwbd_meta( 'original' ),
	__( 'Director', 'imwbd' )       => imwbd_meta( 'director' ),
	__( 'Language', 'imwbd' )       => $lang,
	__( 'Year', 'imwbd' )           => $year,
	__( 'Runtime', 'imwbd' )        => $runtime ? $runtime . ' min' : '',
	__( 'Rating', 'imwbd' )         => $rating ? $rating . '/10' : '',
);
$terms = array();
foreach ( array( 'collections', 'genres' ) as $tax ) {
	$t = get_the_terms( $id, $tax );
	if ( $t && ! is_wp_error( $t ) ) { $terms = array_merge( $terms, $t ); }
}
$bd = has_post_thumbnail() ? get_the_post_thumbnail_url( $id, 'imwbd-poster' ) : '';
if ( imwbd_opt( 'page_bg', '1' ) === '1' ) {
	$pg_m = has_post_thumbnail() ? get_the_post_thumbnail_url( $id, 'large' ) : '';
	$pg_d = imwbd_meta( 'backdrop' ) ? imwbd_meta( 'backdrop' ) : $pg_m;
	if ( $pg_m || $pg_d ) {
		echo '<div class="pgbg" aria-hidden="true" style="--pgd:url(\'' . esc_url( $pg_d ? $pg_d : $pg_m ) . '\');--pgm:url(\'' . esc_url( $pg_m ? $pg_m : $pg_d ) . '\')"></div>';
	}
}
?>
<div class="hero"<?php echo $bd ? ' style="--bd:url(\'' . esc_url( $bd ) . '\')"' : ''; ?>>
	<div class="sh">
		<div class="shp"><?php if ( has_post_thumbnail() ) { the_post_thumbnail( 'imwbd-poster' ); } else { echo imwbd_ph(); } ?></div>
		<div>
			<h1><?php the_title(); ?></h1>
			<div class="chips">
				<?php if ( $rating ) : ?><span class="chip rate"><?php echo imwbd_icon( 'star', 15 ); ?> <b><?php echo esc_html( $rating ); ?></b>/10</span><?php endif; ?>
				<?php if ( $year ) : ?><span class="chip"><?php echo imwbd_icon( 'calendar', 15 ); ?> <?php echo esc_html( $year ); ?></span><?php endif; ?>
				<?php if ( $runtime ) : ?><span class="chip"><?php echo imwbd_icon( 'clock', 15 ); ?> <?php echo esc_html( $runtime ); ?> min</span><?php endif; ?>
				<?php if ( $lang ) : ?><span class="chip"><?php echo imwbd_icon( 'globe', 15 ); ?> <?php echo esc_html( $lang ); ?></span><?php endif; ?>
			</div>
			<div class="tags"><?php foreach ( $terms as $t ) { echo '<a href="' . esc_url( get_term_link( $t ) ) . '">' . esc_html( $t->name ) . '</a>'; } ?></div>
			<div class="acts">
				<?php if ( $servers ) : ?><button type="button" class="btn pri" data-goto="watch"><?php echo imwbd_icon( 'play', 18 ); ?> <?php esc_html_e( 'Watch', 'imwbd' ); ?></button><?php endif; ?>
				<?php if ( $links ) : ?><a class="btn<?php echo $servers ? '' : ' pri'; ?>" href="#links"><?php echo imwbd_icon( 'download', 18 ); ?> <?php esc_html_e( 'Download', 'imwbd' ); ?></a><?php endif; ?>
				<?php if ( $trailer ) : ?><button type="button" class="btn" data-goto="trailer"><?php echo imwbd_icon( 'video', 18 ); ?> <?php esc_html_e( 'Trailer', 'imwbd' ); ?></button><?php endif; ?>
			</div>
		</div>
	</div>
</div>

<div class="stabs">
	<a data-tab="info" class="on"><?php echo imwbd_icon( 'info', 16 ); ?> <?php esc_html_e( 'Info', 'imwbd' ); ?></a>
	<?php if ( $servers ) : ?><a data-tab="watch"><?php echo imwbd_icon( 'play', 16 ); ?> <?php esc_html_e( 'Watch', 'imwbd' ); ?></a><?php endif; ?>
	<?php if ( $trailer ) : ?><a data-tab="trailer"><?php echo imwbd_icon( 'video', 16 ); ?> <?php esc_html_e( 'Trailer', 'imwbd' ); ?></a><?php endif; ?>
	<?php if ( $links ) : ?><a href="#links"><?php echo imwbd_icon( 'link', 16 ); ?> <?php esc_html_e( 'Links', 'imwbd' ); ?></a><?php endif; ?>
	<a data-tab="cast"><?php echo imwbd_icon( 'users', 16 ); ?> <?php esc_html_e( 'Cast', 'imwbd' ); ?></a>
</div>

<div class="body">
	<div class="tp on" id="tp-info">
		<h2 class="plain"><?php esc_html_e( 'Synopsis', 'imwbd' ); ?></h2>
		<div class="entry"><?php the_content(); ?></div>
		<?php if ( $shots ) : ?>
			<div class="cap2"><?php echo imwbd_icon( 'image', 18 ); ?> <?php esc_html_e( 'Screenshots', 'imwbd' ); ?></div>
			<div class="shots"><?php foreach ( $shots as $u ) { echo '<div class="shot"><img src="' . esc_url( $u ) . '" alt="" loading="lazy"></div>'; } ?></div>
		<?php endif; ?>
		<div class="infog"><?php foreach ( $info as $label => $val ) { if ( $val ) { echo '<div class="otl"><span>' . esc_html( $label ) . '</span><span>' . esc_html( $val ) . '</span></div>'; } } ?></div>
	</div>
	<?php if ( $servers ) : $first = reset( $servers ); ?>
		<div class="tp" id="tp-watch">
			<div class="srv"><?php foreach ( $servers as $s ) { printf( '<button type="button" class="%s" data-src="%s">%s</button>', $s === $first ? 'on' : '', esc_url( imwbd_embed_url( $s['url'] ) ), esc_html( $s['name'] ? $s['name'] : 'Server' ) ); } ?></div>
			<div class="pl"><iframe src="<?php echo esc_url( imwbd_embed_url( $first['url'] ) ); ?>" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen" loading="lazy" referrerpolicy="<?php echo esc_attr( imwbd_iframe_ref( $first['url'] ) ); ?>"></iframe></div>
		</div>
	<?php endif; ?>
	<?php if ( $trailer ) : ?>
		<div class="tp" id="tp-trailer"><div class="pl"><iframe src="<?php echo esc_url( imwbd_embed_url( $trailer ) ); ?>" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>
	<?php endif; ?>
	<div class="tp" id="tp-cast">
		<?php if ( $pgroups ) :
			$titles = array( 'dir' => get_post_type() === 'tvshows' ? __( 'Creator', 'imwbd' ) : __( 'Director', 'imwbd' ), 'cast' => __( 'Cast', 'imwbd' ) );
			foreach ( array( 'dir', 'cast' ) as $g ) : if ( empty( $pgroups[ $g ] ) ) { continue; } ?>
			<h2 class="plain pgh"><?php echo esc_html( $titles[ $g ] ); ?></h2>
			<ul class="ppl">
			<?php foreach ( $pgroups[ $g ] as $pp ) : ?>
				<li><span class="pph"><?php echo ! empty( $pp['url'] ) ? '<img src="' . esc_url( $pp['url'] ) . '" alt="' . esc_attr( $pp['name'] ) . '" loading="lazy">' : '<i>' . esc_html( imwbd_initial( $pp['name'] ) ) . '</i>'; ?></span><span class="ppt"><b><?php echo esc_html( $pp['name'] ); ?></b><?php if ( ! empty( $pp['role'] ) ) : ?><small><?php echo esc_html( $pp['role'] ); ?></small><?php endif; ?></span></li>
			<?php endforeach; ?>
			</ul>
		<?php endforeach; else : ?>
			<h2 class="plain"><?php esc_html_e( 'Cast', 'imwbd' ); ?></h2>
			<p class="syn"><?php echo $cast ? esc_html( $cast ) : esc_html__( 'No cast listed.', 'imwbd' ); ?></p>
		<?php endif; ?>
	</div>
</div>

<?php if ( $links ) : ?>
<div class="lh" id="links"><?php echo imwbd_icon( 'download', 22 ); ?> <?php esc_html_e( 'Links', 'imwbd' ); ?></div>
<div class="lt-wrap"><table class="lt">
	<tr><th><?php esc_html_e( 'Link', 'imwbd' ); ?></th><th><?php esc_html_e( 'Quality', 'imwbd' ); ?></th><th><?php esc_html_e( 'Language', 'imwbd' ); ?></th><th><?php esc_html_e( 'Size', 'imwbd' ); ?></th></tr>
	<?php foreach ( $links as $l ) : ?>
		<?php if ( $grouped ) { $rk = imwbd_q_rank( $l ); if ( $rk !== $prev_q ) { $prev_q = $rk; echo '<tr class="qh"><td colspan="4">' . esc_html( imwbd_q_label( $rk ) ) . '</td></tr>'; } } ?>
		<tr>
			<td><?php echo $l['url'] ? '<a class="dl" href="' . esc_url( imwbd_link_url( $l['url'] ) ) . '" target="_blank" rel="noopener nofollow">' . imwbd_icon( 'download', 15 ) . ' ' . esc_html( $l['label'] ? $l['label'] : 'Download' ) . '</a>' : esc_html( $l['label'] ); ?></td>
			<td><i><?php echo esc_html( $l['quality'] ); ?></i></td>
			<td><?php echo esc_html( $l['lang'] ); ?></td>
			<td><?php echo esc_html( $l['size'] ? $l['size'] : '----' ); ?></td>
		</tr>
	<?php endforeach; ?>
</table></div>
<?php endif; ?>

<div class="share"><span><?php echo imwbd_icon( 'share', 18 ); ?> <?php esc_html_e( 'Share', 'imwbd' ); ?></span>
	<a style="background:#3b5998" target="_blank" rel="noopener" href="<?php echo esc_url( 'https://www.facebook.com/sharer/sharer.php?u=' . rawurlencode( get_permalink() ) ); ?>"><?php echo imwbd_icon( 'fb', 16 ); ?> Facebook</a>
	<a style="background:#14171a" target="_blank" rel="noopener" href="<?php echo esc_url( 'https://twitter.com/intent/tweet?url=' . rawurlencode( get_permalink() ) . '&text=' . rawurlencode( get_the_title() ) ); ?>"><?php echo imwbd_icon( 'x', 16 ); ?> X</a>
	<a style="background:#cb2027" target="_blank" rel="noopener" href="<?php echo esc_url( 'https://pinterest.com/pin/create/button/?url=' . rawurlencode( get_permalink() ) ); ?>"><?php echo imwbd_icon( 'pin', 16 ); ?> Pinterest</a>
</div>

<?php
$sim_args = array( 'post_type' => get_post_type(), 'posts_per_page' => 6, 'post__not_in' => array( $id ), 'no_found_rows' => true );
$g = get_the_terms( $id, 'genres' );
if ( $g && ! is_wp_error( $g ) ) { $sim_args['tax_query'] = array( array( 'taxonomy' => 'genres', 'field' => 'term_id', 'terms' => wp_list_pluck( $g, 'term_id' ) ) ); }
$sim = new WP_Query( $sim_args );
if ( $sim->have_posts() ) : ?>
	<div class="simh"><h4><?php esc_html_e( 'Similar titles', 'imwbd' ); ?></h4>
	<div class="sims"><?php while ( $sim->have_posts() ) : $sim->the_post(); ?>
		<div class="sm c"><a href="<?php the_permalink(); ?>" title="<?php the_title_attribute(); ?>"><div class="p"><?php if ( has_post_thumbnail() ) { the_post_thumbnail( 'imwbd-poster', array( 'loading' => 'lazy' ) ); } else { echo imwbd_ph(); } ?><span class="play"><?php echo imwbd_icon( 'play', 18 ); ?></span></div></a></div>
	<?php endwhile; wp_reset_postdata(); ?></div></div>
<?php endif; ?>

<div class="crumb"><a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php esc_html_e( 'Home', 'imwbd' ); ?></a> <?php echo imwbd_icon( 'right', 12 ); ?> <a href="<?php echo esc_url( get_post_type_archive_link( get_post_type() ) ); ?>"><?php echo esc_html( get_post_type_object( get_post_type() )->labels->name ); ?></a> <?php echo imwbd_icon( 'right', 12 ); ?> <?php the_title(); ?></div>
<?php if ( comments_open() || get_comments_number() ) { comments_template(); }
