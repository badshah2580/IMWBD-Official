<form role="search" method="get" class="search-form" action="<?php echo esc_url( home_url( '/' ) ); ?>">
	<input type="search" name="s" value="<?php echo esc_attr( get_search_query() ); ?>" placeholder="<?php esc_attr_e( 'Search...', 'imwbd' ); ?>">
	<button type="submit" aria-label="Search"><?php echo imwbd_icon( 'search', 18 ); ?></button>
</form>
