<?php if ( post_password_required() ) { return; } ?>
<div class="comments-box">
	<?php if ( have_comments() ) : ?>
		<h2><?php esc_html_e( 'Comments', 'imwbd' ); ?></h2>
		<?php wp_list_comments( array( 'style' => 'div', 'avatar_size' => 36 ) ); ?>
	<?php endif; ?>
	<?php comment_form(); ?>
</div>
