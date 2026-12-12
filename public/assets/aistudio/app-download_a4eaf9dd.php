<?php
get_header();
$apk  = imwbd_app_apk();
$name = imwbd_app_title();
$dev  = trim( (string) imwbd_opt( 'app_dev', '' ) ) !== '' ? trim( (string) imwbd_opt( 'app_dev', '' ) ) : get_bloginfo( 'name' );
$ver  = imwbd_opt( 'app_ver', '1.0.0' );
$size = imwbd_app_size();
$andr = imwbd_opt( 'app_android', '7.0+' );
$upd  = imwbd_opt( 'app_updated', '' );
$tg   = esc_url( imwbd_opt( 'app_telegram', '' ) );
$fb   = esc_url( imwbd_opt( 'app_facebook', '' ) );
$desc = trim( (string) imwbd_opt( 'app_desc', '' ) ) !== '' ? trim( (string) imwbd_opt( 'app_desc', '' ) ) : sprintf( 'The official %s app: browse and download movies, web series and anime in Dual Audio, Hindi, Bangla and English, in 480p, 720p and 1080p.', $name );
$file = $apk ? rawurldecode( basename( (string) wp_parse_url( $apk, PHP_URL_PATH ) ) ) : '';
$stats   = imwbd_app_stats();
$reviews = imwbd_app_reviews( 30 );
$dls  = (int) get_option( 'imwbd_app_dl_count', 0 );
$ic   = imwbd_pwa_icon_url( 192 );
$bn   = function ( $s ) { return preg_match( '/\p{Bengali}/u', (string) $s ) ? ' lang="bn"' : ''; };
$svg  = function ( $d ) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>'; };
$I = array(
	'dl' => $svg( '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>' ),
	'info' => $svg( '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>' ),
	'link' => $svg( '<path d="M14 5h5v5M19 5l-8 8M10 7H6a1 1 0 00-1 1v10a1 1 0 001 1h10a1 1 0 001-1v-4"/>' ),
	'shield' => $svg( '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>' ),
	'phone' => $svg( '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>' ),
	'tab' => $svg( '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M11 18h2"/>' ),
	'tv' => $svg( '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>' ),
	'pc' => $svg( '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>' ),
	'play' => $svg( '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>' ),
	'q' => $svg( '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.8.6-1.5 1-1.5 2M12 17v.5"/>' ),
	'bolt' => $svg( '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>' ),
	'lang' => $svg( '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>' ),
	'hd' => $svg( '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>' ),
	'search' => $svg( '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>' ),
);
$pct = $stats['count'] ? max( 0, min( 100, round( $stats['avg'] / 5 * 100 ) ) ) : 0;
?>
<div class="ap" style="--ap-on:<?php echo esc_attr( imwbd_app_on_accent() ); ?>">
<nav class="ap-bc"><a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php esc_html_e( 'Home', 'imwbd' ); ?></a> / <span><?php esc_html_e( 'App download', 'imwbd' ); ?></span></nav>
<div class="ap-grid">
<main class="ap-main">

<section class="ap-card ap-hero">
	<div class="ap-head">
		<img class="ap-ico" src="<?php echo esc_url( $ic ); ?>" alt="" width="84" height="84">
		<div class="ap-hd">
			<h1><?php echo esc_html( $name ); ?></h1>
			<a class="ap-dev" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo esc_html( $dev ); ?> Official</a>
			<div class="ap-sub"><?php esc_html_e( 'Entertainment', 'imwbd' ); ?> · Android &amp; TV</div>
			<?php if ( $stats['count'] ) : ?><div class="ap-rate"><span class="ap-stars" style="--p:<?php echo (int) $pct; ?>%">★★★★★</span> <b><?php echo esc_html( $stats['avg'] ); ?></b> <i>(<?php echo (int) $stats['count']; ?>)</i></div><?php endif; ?>
		</div>
	</div>
	<p class="ap-desc"><?php echo esc_html( $desc ); ?></p>
	<div class="ap-dlbox">
		<div class="ap-dlh"><?php echo $I['dl']; // phpcs:ignore ?> <b><?php esc_html_e( 'Download for Android', 'imwbd' ); ?></b><span class="ap-free"><?php esc_html_e( '100% FREE', 'imwbd' ); ?></span></div>
		<div class="ap-facts">
			<div><small><?php esc_html_e( 'Version', 'imwbd' ); ?></small><b><?php echo esc_html( $ver ); ?></b></div>
			<?php if ( $size !== '' ) : ?><div><small><?php esc_html_e( 'File size', 'imwbd' ); ?></small><b><?php echo esc_html( $size ); ?></b></div><?php endif; ?>
			<div><small><?php esc_html_e( 'Requires', 'imwbd' ); ?></small><b>Android <?php echo esc_html( $andr ); ?></b></div>
			<div><small><?php esc_html_e( 'Format', 'imwbd' ); ?></small><b>APK</b></div>
		</div>
		<?php if ( $apk ) : ?>
			<a class="ap-btn" href="<?php echo esc_url( imwbd_app_dl_url() ); ?>" rel="nofollow"><?php echo $I['dl']; // phpcs:ignore ?> <?php esc_html_e( 'Download APK', 'imwbd' ); ?></a>
			<p class="ap-file"><?php echo esc_html( $file ); ?> · <?php esc_html_e( 'Direct download', 'imwbd' ); ?></p>
			<div class="ap-warn" lang="bn">⚠️ <b>ডাউনলোড ১০০% শেষ হলে তবেই Install চাপুন।</b> ফাইল পুরো না হলে "package appears to be invalid / পার্স করা যায়নি" দেখাবে। নেট কেটে গেলে আবার সম্পূর্ণ ডাউনলোড করুন।</div>
		<?php else : ?>
			<span class="ap-btn ap-off"><?php esc_html_e( 'APK coming soon', 'imwbd' ); ?></span>
			<p class="ap-file"><?php esc_html_e( 'You can already install the web app from your browser (see below).', 'imwbd' ); ?></p>
		<?php endif; ?>
		<div class="ap-pwa" id="ap-pwa" hidden>
			<button type="button" class="ap-btn ap-ghost" id="ap-pwa-btn"><?php echo $I['phone']; // phpcs:ignore ?> <?php esc_html_e( 'Install the web app (any device)', 'imwbd' ); ?></button>
		</div>
		<a class="ap-how" href="#ap-install"><?php esc_html_e( 'How to install', 'imwbd' ); ?> ↓</a>
	</div>
</section>

<section class="ap-card" id="ap-reviews">
	<h2><?php esc_html_e( 'Ratings & Reviews', 'imwbd' ); ?></h2>
	<?php if ( $stats['count'] ) : ?>
	<div class="ap-sum">
		<div class="ap-big"><b><?php echo esc_html( number_format( $stats['avg'], 1 ) ); ?></b><span class="ap-stars" style="--p:<?php echo (int) $pct; ?>%">★★★★★</span><small><?php echo (int) $stats['count']; ?> <?php esc_html_e( 'ratings', 'imwbd' ); ?></small></div>
		<div class="ap-bars">
			<?php for ( $i = 5; $i >= 1; $i-- ) : $w = $stats['count'] ? round( $stats['dist'][ $i ] / $stats['count'] * 100 ) : 0; ?>
			<div class="ap-bar"><span><?php echo (int) $i; ?> ★</span><i><u style="width:<?php echo (int) $w; ?>%"></u></i><em><?php echo (int) $stats['dist'][ $i ]; ?></em></div>
			<?php endfor; ?>
		</div>
	</div>
	<?php else : ?>
	<p class="ap-muted"><?php esc_html_e( 'No ratings yet. Be the first to rate the app.', 'imwbd' ); ?></p>
	<?php endif; ?>

	<div class="ap-form" id="ap-form">
		<h3><?php esc_html_e( 'Rate this app', 'imwbd' ); ?></h3>
		<p class="ap-muted"><?php esc_html_e( 'Your feedback helps others make the right choice.', 'imwbd' ); ?></p>
		<div class="ap-pick" role="radiogroup" aria-label="Rating"><?php for ( $i = 1; $i <= 5; $i++ ) { echo '<button type="button" data-v="' . (int) $i . '" aria-label="' . (int) $i . ' star">★</button>'; } ?></div>
		<label><?php esc_html_e( 'Name', 'imwbd' ); ?><input type="text" id="ap-name" maxlength="40" placeholder="<?php esc_attr_e( 'Your name', 'imwbd' ); ?>"></label>
		<label><?php esc_html_e( 'Your review (optional)', 'imwbd' ); ?><textarea id="ap-text" maxlength="600" rows="3" placeholder="<?php esc_attr_e( 'Share your experience...', 'imwbd' ); ?>"></textarea></label>
		<input type="text" id="ap-hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0">
		<button type="button" class="ap-btn" id="ap-send"><?php esc_html_e( 'Submit Rating', 'imwbd' ); ?></button>
		<p class="ap-msg" id="ap-msg" role="status"></p>
	</div>

	<?php if ( $reviews ) : ?>
	<div class="ap-rvh"><h3><?php esc_html_e( 'User Reviews', 'imwbd' ); ?> (<?php echo (int) $stats['count']; ?>)</h3>
		<div class="ap-tabs"><button type="button" class="on" data-s="new"><?php esc_html_e( 'Latest', 'imwbd' ); ?></button><button type="button" data-s="hi"><?php esc_html_e( 'Highest Rated', 'imwbd' ); ?></button><button type="button" data-s="lo"><?php esc_html_e( 'Lowest Rated', 'imwbd' ); ?></button></div></div>
	<div class="ap-rvs" id="ap-rvs">
		<?php foreach ( $reviews as $r ) : ?>
		<article class="ap-rv" data-r="<?php echo (int) $r['rating']; ?>" data-t="<?php echo (int) $r['ts']; ?>">
			<div class="ap-av"><?php echo esc_html( mb_strtoupper( mb_substr( $r['name'], 0, 1 ) ) ); ?></div>
			<div class="ap-rb"><b><?php echo esc_html( $r['name'] ); ?></b>
				<div class="ap-rm"><span class="ap-stars" style="--p:<?php echo (int) ( $r['rating'] * 20 ); ?>%">★★★★★</span> <small><?php echo esc_html( $r['date'] ); ?></small></div>
				<?php if ( $r['text'] !== '' ) { echo '<p' . $bn( $r['text'] ) . '>' . esc_html( $r['text'] ) . '</p>'; } ?></div>
		</article>
		<?php endforeach; ?>
	</div>
	<?php endif; ?>
</section>

<section class="ap-card" id="ap-security">
	<h2><?php echo $I['shield']; // phpcs:ignore ?> <?php esc_html_e( 'Security & Privacy', 'imwbd' ); ?></h2>
	<ul class="ap-list" lang="bn">
		<li>শুধু <b>এই অফিসিয়াল পেজ</b> থেকে অ্যাপ ডাউনলোড করুন। অন্য কোনো সাইট বা গ্রুপ থেকে নয়।</li>
		<li>অ্যাপটি আমাদের ওয়েবসাইটেরই অ্যাপ-রূপ: ওয়েবসাইটটাই অ্যাপের ভেতরে খোলে। কন্টাক্ট, এসএমএস, কল হিস্ট্রি, ক্যামেরা বা লোকেশনের অনুমতি চায় না; শুধু নোটিফিকেশন দেখানোর অনুমতি চায়।</li>
		<li>নিজে যাচাই করুন: Settings → Apps → <?php echo esc_html( $name ); ?> → Permissions।</li>
		<li>ইনস্টলের সময় Google Play Protect সতর্কতা দিতে পারে, কারণ অ্যাপটি Play Store-এর বাইরে থেকে আসছে। সন্দেহ হলে ইনস্টল করবেন না, সরাসরি ব্রাউজারে সাইট ব্যবহার করুন।</li>
		<li>কোনো বিজ্ঞাপন বা লিংকে PIN, OTP, পাসওয়ার্ড বা ব্যক্তিগত তথ্য কখনো দেবেন না।</li>
	</ul>
	<div class="ap-note" lang="bn"><b><?php esc_html_e( 'Official download notice', 'imwbd' ); ?></b><br>এই অ্যাপ Google Play Store-এ প্রকাশ করা হয়নি। অন্য কোনো ওয়েবসাইট বা অননুমোদিত উৎস থেকে <?php echo esc_html( $name ); ?> নামে কোনো অ্যাপ ডাউনলোড করবেন না।</div>
</section>

<section class="ap-card" id="ap-devices">
	<h2><?php echo $I['pc']; // phpcs:ignore ?> <?php esc_html_e( 'Supported devices', 'imwbd' ); ?></h2>
	<div class="ap-cols">
		<div class="ap-mini"><?php echo $I['phone']; // phpcs:ignore ?><b>Android Phone</b><span>Android <?php echo esc_html( $andr ); ?></span></div>
		<div class="ap-mini"><?php echo $I['tab']; // phpcs:ignore ?><b>Android Tablet</b><span>Android <?php echo esc_html( $andr ); ?></span></div>
		<div class="ap-mini"><?php echo $I['tv']; // phpcs:ignore ?><b>Android TV</b><span>Google TV &amp; compatible Android TVs</span></div>
		<div class="ap-mini"><?php echo $I['pc']; // phpcs:ignore ?><b>Windows PC</b><span>Chrome / Edge (web app)</span></div>
		<div class="ap-mini"><?php echo $I['phone']; // phpcs:ignore ?><b>iPhone / iPad</b><span>Safari (Add to Home Screen)</span></div>
	</div>
</section>

<section class="ap-card" id="ap-about">
	<h2><?php echo $I['play']; // phpcs:ignore ?> <?php printf( esc_html__( 'About %s', 'imwbd' ), esc_html( $name ) ); ?></h2>
	<p class="ap-muted"><?php esc_html_e( 'Everything on the website, in one tap on your home screen.', 'imwbd' ); ?></p>
	<div class="ap-cols ap-two">
		<div class="ap-mini"><?php echo $I['hd']; // phpcs:ignore ?><b>480p · 720p · 1080p</b><span><?php esc_html_e( 'Pick the quality that fits your data.', 'imwbd' ); ?></span></div>
		<div class="ap-mini"><?php echo $I['lang']; // phpcs:ignore ?><b>Dual Audio, Hindi, Bangla, English</b><span><?php esc_html_e( 'Movies and series in many languages.', 'imwbd' ); ?></span></div>
		<div class="ap-mini"><?php echo $I['search']; // phpcs:ignore ?><b><?php esc_html_e( 'Movies, series and anime', 'imwbd' ); ?></b><span><?php esc_html_e( 'Search and browse by genre and year.', 'imwbd' ); ?></span></div>
		<div class="ap-mini"><?php echo $I['bolt']; // phpcs:ignore ?><b><?php esc_html_e( 'Fast and light', 'imwbd' ); ?></b><span><?php esc_html_e( 'Opens like an app, no browser bar.', 'imwbd' ); ?></span></div>
	</div>
</section>

<section class="ap-card" id="ap-install">
	<h2><?php echo $I['dl']; // phpcs:ignore ?> <?php printf( esc_html__( 'How to install %s', 'imwbd' ), esc_html( $name ) ); ?></h2>
	<div class="ap-step"><h3><?php echo $I['phone']; // phpcs:ignore ?> Android Phone &amp; Tablet</h3>
		<ol><li>Download the APK <b>fully, wait until it reaches 100%</b>, using the official button above.</li><li>Open the file from your browser's downloads or your file manager.</li><li>If asked, allow installs from this source (Chrome or your file manager) for this one time.</li><li>Install and open the app. Turn the install permission off again afterwards.</li></ol></div>
	<div class="ap-step"><h3><?php echo $I['tv']; // phpcs:ignore ?> Android TV &amp; Google TV</h3>
		<ol><li>Confirm your TV or box supports installing APK files.</li><li>Copy the APK with a USB drive or a trusted file transfer app.</li><li>Open it in a file manager on the TV and follow the install prompts.</li><li>Open <?php echo esc_html( $name ); ?> from the apps menu.</li></ol>
		<p class="ap-muted">Samsung Tizen and LG webOS do not support Android APKs. Use the website in the TV browser.</p></div>
	<div class="ap-step"><h3><?php echo $I['pc']; // phpcs:ignore ?> Windows PC (Chrome / Edge)</h3>
		<ol><li>Open <b><?php echo esc_html( wp_parse_url( home_url( '/' ), PHP_URL_HOST ) ); ?></b> in Chrome or Edge.</li><li>Click the install icon at the right of the address bar (or menu → Install app).</li><li>Press Install. The app appears in your Start menu and desktop.</li></ol></div>
	<div class="ap-step"><h3><?php echo $I['phone']; // phpcs:ignore ?> iPhone &amp; iPad (Safari)</h3>
		<ol><li>Open the website in <b>Safari</b>.</li><li>Tap the Share button.</li><li>Choose <b>Add to Home Screen</b> and tap Add.</li></ol></div>
	<div class="ap-note ap-soft">Keep your phone's security protections enabled. Do not bypass a warning you do not understand.</div>
</section>

<section class="ap-card" id="ap-faq">
	<h2><?php echo $I['q']; // phpcs:ignore ?> <?php esc_html_e( 'Frequently asked questions', 'imwbd' ); ?></h2>
	<?php
	$faq = array(
		array( 'Google Play Store-এ অ্যাপটি পাওয়া যাবে?', 'না। অ্যাপটি Google Play Store-এ প্রকাশ করা হয়নি। অফিসিয়াল ডাউনলোড পেজ (এই পেজ) ব্যবহার করুন।' ),
		array( 'APK নিরাপদ কি না কীভাবে যাচাই করব?', 'Google Play Protect চালু রাখুন এবং Settings → Apps → ' . $name . ' → Permissions-এ গিয়ে অনুমতি নিজে দেখুন। কোনো স্ক্যানই শতভাগ নিরাপত্তার নিশ্চয়তা দেয় না।' ),
		array( 'Can I install on a Smart TV?', 'Compatible Android TV and Google TV devices may support installation. Samsung Tizen and LG webOS cannot install Android APKs.' ),
		array( 'Can I use it on iPhone or Windows?', 'The APK is for Android only. On iPhone use Safari → Share → Add to Home Screen. On Windows install the web app from Chrome or Edge.' ),
		array( 'How do I update the app?', 'Check this official page for new versions. The app shows the latest website content automatically.' ),
	);
	foreach ( $faq as $f ) { echo '<details class="ap-q"' . $bn( $f[0] . $f[1] ) . '><summary>' . esc_html( $f[0] ) . '</summary><p>' . esc_html( $f[1] ) . '</p></details>'; }
	?>
</section>

</main>
<aside class="ap-side">
	<section class="ap-card">
		<h2><?php echo $I['info']; // phpcs:ignore ?> <?php esc_html_e( 'App information', 'imwbd' ); ?></h2>
		<dl class="ap-dl">
			<div><dt><?php esc_html_e( 'Developer', 'imwbd' ); ?></dt><dd><?php echo esc_html( $dev ); ?></dd></div>
			<div><dt><?php esc_html_e( 'Category', 'imwbd' ); ?></dt><dd><?php esc_html_e( 'Entertainment', 'imwbd' ); ?></dd></div>
			<?php if ( $upd !== '' ) : ?><div><dt><?php esc_html_e( 'Updated', 'imwbd' ); ?></dt><dd><?php echo esc_html( $upd ); ?></dd></div><?php endif; ?>
			<?php if ( $dls > 0 ) : ?><div><dt><?php esc_html_e( 'Downloads', 'imwbd' ); ?></dt><dd><?php echo esc_html( number_format_i18n( $dls ) ); ?></dd></div><?php endif; ?>
		</dl>
	</section>
	<section class="ap-card">
		<h2><?php echo $I['lang']; // phpcs:ignore ?> <?php esc_html_e( 'Official links', 'imwbd' ); ?></h2>
		<div class="ap-links">
			<a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo $I['link']; // phpcs:ignore ?> <?php echo esc_html( $name ); ?> website</a>
			<?php if ( $tg ) : ?><a href="<?php echo $tg; // phpcs:ignore ?>" target="_blank" rel="noopener"><?php echo $I['link']; // phpcs:ignore ?> Telegram</a><?php endif; ?>
			<?php if ( $fb ) : ?><a href="<?php echo $fb; // phpcs:ignore ?>" target="_blank" rel="noopener"><?php echo $I['link']; // phpcs:ignore ?> Facebook community</a><?php endif; ?>
		</div>
	</section>
</aside>
</div>
<p class="ap-foot">© <?php echo esc_html( gmdate( 'Y' ) ); ?> <?php echo esc_html( $name ); ?> · <?php esc_html_e( 'Official app download page', 'imwbd' ); ?></p>
</div>
<?php get_footer();
