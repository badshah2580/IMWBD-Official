</main>
<?php if ( imwbd_opt( 'show_sidebar', '1' ) === '1' ) { get_sidebar(); } ?>
</div>
<footer class="ft">
	<div class="ft-in">
		<div class="col">
			<div class="brand"><a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo has_custom_logo() ? wp_get_attachment_image( get_theme_mod( 'custom_logo' ), 'full', false, array( 'class' => 'ft-logo', 'alt' => get_bloginfo( 'name' ) ) ) : esc_html( get_bloginfo( 'name' ) ); ?></a></div>
			<?php $note = imwbd_opt( 'footer_notice' ); if ( $note ) { echo '<p>' . wp_kses_post( $note ) . '</p>'; } ?>
		</div>
		<div class="col">
			<b><?php echo imwbd_icon( 'mail', 18 ); ?> <?php esc_html_e( 'Contact or Report Anything Here', 'imwbd' ); ?></b>
			<?php $mail = imwbd_opt( 'footer_email' ); if ( $mail ) : ?><a class="m" href="mailto:<?php echo esc_attr( $mail ); ?>"><?php echo esc_html( $mail ); ?></a><?php endif; ?>
		</div>
		<?php if ( imwbd_app_footer_show() ) : ?>
		<div class="col ft-app">
			<b><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg> <?php echo esc_html( sprintf( __( 'Get the %s App', 'imwbd' ), imwbd_app_title() ) ); ?></b>
			<a class="ft-appbtn" href="<?php echo esc_url( imwbd_app_url() ); ?>" style="color:<?php echo esc_attr( imwbd_app_on_accent() ); ?>"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg> <?php esc_html_e( 'Download App (Android)', 'imwbd' ); ?></a>
		</div>
		<?php endif; ?>
		<div class="copy">&copy; <?php echo esc_html( gmdate( 'Y' ) ); ?> <?php bloginfo( 'name' ); ?></div>
	</div>
	<button class="top" aria-label="<?php esc_attr_e( 'Back to top', 'imwbd' ); ?>"><?php echo imwbd_icon( 'up', 20 ); ?></button>
</footer>
</div>
<?php wp_footer(); ?>
</body>
</html>
