import JSZip from 'jszip';

const EXPECTED_SHA256 =
  'AE:4C:66:3B:14:06:23:43:5B:EB:19:5E:41:AA:8B:99:E5:48:CF:E7:A3:DA:22:C4:14:D6:3E:EA:C7:5D:BD:8B';

export async function generateImwbdAndroidZip(): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder('imwbd-android');
  if (!root) throw new Error('Unable to initialize zip archive');

  root.file(
    '.gitignore',
    `.gradle/
local.properties
.idea/
*.iml
build/
app/build/
*.jks
*.keystore
release-keystore.jks
`,
  );

  root.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  );

  root.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "IMWBD"
include(":app")
`,
  );

  root.file(
    'build.gradle.kts',
    `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
}
`,
  );

  root.file(
    'gradle/libs.versions.toml',
    `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
lifecycle = "2.8.7"
activityCompose = "1.9.3"
composeBom = "2024.11.00"
navigationCompose = "2.8.4"
retrofit = "2.11.0"
okhttp = "4.12.0"
kotlinxSerialization = "1.7.3"
retrofitSerializationConverter = "1.0.0"
coil = "2.7.0"
room = "2.6.1"
datastore = "1.1.1"
work = "2.10.0"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-navigation-compose = { group = "androidx.navigation", name = "navigation-compose", version.ref = "navigationCompose" }
retrofit = { group = "com.squareup.retrofit2", name = "retrofit", version.ref = "retrofit" }
retrofit-kotlinx-serialization = { group = "com.jakewharton.retrofit", name = "retrofit2-kotlinx-serialization-converter", version.ref = "retrofitSerializationConverter" }
okhttp = { group = "com.squareup.okhttp3", name = "okhttp", version.ref = "okhttp" }
kotlinx-serialization-json = { group = "org.jetbrains.kotlinx", name = "kotlinx-serialization-json", version.ref = "kotlinxSerialization" }
coil-compose = { group = "io.coil-kt", name = "coil-compose", version.ref = "coil" }
androidx-datastore-preferences = { group = "androidx.datastore", name = "datastore-preferences", version.ref = "datastore" }
androidx-work-runtime-ktx = { group = "androidx.work", name = "work-runtime-ktx", version.ref = "work" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }
`,
  );

  root.file(
    'app/build.gradle.kts',
    `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "com.imwbd.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.imwbd.app"
        minSdk = 24
        targetSdk = 36
        versionCode = 2
        versionName = "2.0.0"
    }

    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("KEYSTORE_FILE") ?: project.findProperty("KEYSTORE_FILE")?.toString()
            if (!keystorePath.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("KEYSTORE_PASSWORD") ?: project.findProperty("KEYSTORE_PASSWORD")?.toString()
                keyAlias = System.getenv("KEY_ALIAS") ?: project.findProperty("KEY_ALIAS")?.toString()
                keyPassword = System.getenv("KEY_PASSWORD") ?: project.findProperty("KEY_PASSWORD")?.toString()
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val hasSigning = !System.getenv("KEYSTORE_FILE").isNullOrBlank() || project.hasProperty("KEYSTORE_FILE")
            if (hasSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.retrofit)
    implementation(libs.retrofit.kotlinx.serialization)
    implementation(libs.okhttp)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.coil.compose)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.work.runtime.ktx)
}
`,
  );

  root.file(
    'app/proguard-rules.pro',
    `-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.imwbd.app.data.**$$serializer { *; }
-keepclassmembers class com.imwbd.app.data.** {
    *** Companion;
}
-keepclasseswithmembers class com.imwbd.app.data.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Retrofit
-keepattributes Signature, Exceptions
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}
-dontwarn okio.**
-dontwarn javax.annotation.**

# Room
-keep class * extends androidx.room.RoomDatabase
-dontwarn androidx.room.paging.**
`,
  );

  root.file(
    'app/src/main/AndroidManifest.xml',
    `<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.IMWBD"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@style/Theme.IMWBD">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`,
  );

  root.file(
    'app/src/main/res/values/strings.xml',
    `<resources>
    <string name="app_name">IMWBD</string>
    <string name="loading_site">Connecting to IMWBD…</string>
    <string name="retry">Retry</string>
</resources>
`,
  );

  root.file(
    'app/src/main/res/values/themes.xml',
    `<resources>
    <style name="Theme.IMWBD" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">#0E1215</item>
        <item name="android:statusBarColor">#0E1215</item>
        <item name="android:navigationBarColor">#0E1215</item>
    </style>
</resources>
`,
  );

  root.file(
    'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  );

  root.file(
    'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  );

  root.file(
    'app/src/main/res/drawable/ic_launcher_background.xml',
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0E1215"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`,
  );

  root.file(
    'app/src/main/res/drawable/ic_launcher_foreground.xml',
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#151A1E"
        android:strokeColor="#00B7BA"
        android:strokeWidth="4"
        android:pathData="M54,24 A30,30 0 1,1 53.9,24 Z" />
    <path
        android:fillColor="#00B7BA"
        android:pathData="M46,39 L70,54 L46,69 Z" />
</vector>
`,
  );

  root.file(
    'app/src/main/java/com/imwbd/app/ui/theme/Color.kt',
    `package com.imwbd.app.ui.theme

import androidx.compose.ui.graphics.Color

val BgCanvas = Color(0xFF0E1215)
val Surface1 = Color(0xFF151A1E)
val Surface2 = Color(0xFF1B2127)
val Surface3 = Color(0xFF232A31)
val AccentTeal = Color(0xFF00B7BA)
val GoldStar = Color(0xFFF5B50A)
val TextPrimary = Color(0xFFE9EDF0)
val TextMuted = Color(0xFF8B959D)
`,
  );

  root.file(
    'app/src/main/java/com/imwbd/app/ui/theme/Theme.kt',
    `package com.imwbd.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkScheme = darkColorScheme(
    primary = AccentTeal,
    onPrimary = Color(0xFF04171A),
    background = BgCanvas,
    onBackground = TextPrimary,
    surface = Surface1,
    onSurface = TextPrimary,
    surfaceVariant = Surface2,
    onSurfaceVariant = TextMuted
)

@Composable
fun ImwbdTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DarkScheme,
        content = content
    )
}
`,
  );

  root.file(
    'app/src/main/java/com/imwbd/app/data/ApiModels.kt',
    `package com.imwbd.app.data

import kotlinx.serialization.Serializable

@Serializable
data class AppInfo(
    val version: String = "",
    val updated: String = "",
    val download_page: String = "",
    val apk: String = ""
)

@Serializable
data class ConfigResponse(
    val name: String = "IMWBD",
    val url: String = "",
    val accent: String = "#00b7ba",
    val app: AppInfo = AppInfo(),
    val telegram: String = "",
    val facebook: String = ""
)
`,
  );

  root.file(
    'app/src/main/java/com/imwbd/app/data/ImwbdApi.kt',
    `package com.imwbd.app.data

import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.http.GET
import java.util.concurrent.TimeUnit

interface ImwbdApi {
    @GET("config")
    suspend fun getConfig(): ConfigResponse

    companion object {
        private const val BASE_URL = "https://imwbd.zhlaundry.com/wp-json/imwbd/v1/"

        private val json = Json {
            ignoreUnknownKeys = true
            coerceInputValues = true
        }

        fun create(): ImwbdApi {
            val client = OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(15, TimeUnit.SECONDS)
                .build()

            return Retrofit.Builder()
                .baseUrl(BASE_URL)
                .client(client)
                .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
                .build()
                .create(ImwbdApi::class.java)
        }
    }
}
`,
  );

  root.file(
    'app/src/main/java/com/imwbd/app/MainActivity.kt',
    `package com.imwbd.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imwbd.app.data.ConfigResponse
import com.imwbd.app.data.ImwbdApi
import com.imwbd.app.ui.theme.AccentTeal
import com.imwbd.app.ui.theme.BgCanvas
import com.imwbd.app.ui.theme.ImwbdTheme
import com.imwbd.app.ui.theme.Surface1
import com.imwbd.app.ui.theme.TextMuted
import com.imwbd.app.ui.theme.TextPrimary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ImwbdTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = BgCanvas
                ) {
                    AppRoot()
                }
            }
        }
    }
}

@Composable
private fun AppRoot() {
    val api = remember { ImwbdApi.create() }
    val scope = rememberCoroutineScope()
    var showSplash by remember { mutableStateOf(true) }
    var config by remember { mutableStateOf<ConfigResponse?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun loadConfig() {
        scope.launch {
            errorMsg = null
            try {
                config = api.getConfig()
            } catch (t: Throwable) {
                errorMsg = t.message ?: "Network error"
            }
        }
    }

    LaunchedEffect(Unit) {
        loadConfig()
        delay(900)
        showSplash = false
    }

    if (showSplash) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(BgCanvas),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    modifier = Modifier
                        .size(88.dp)
                        .clip(CircleShape)
                        .background(Surface1),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "▶",
                        color = AccentTeal,
                        fontSize = 36.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Spacer(modifier = Modifier.height(16.dp))
                Text(
                    text = "IMWBD",
                    color = TextPrimary,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        when {
            config != null -> {
                Text(
                    text = config!!.name,
                    style = MaterialTheme.typography.headlineLarge,
                    color = AccentTeal,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = config!!.url,
                    color = TextMuted,
                    fontSize = 14.sp
                )
                Spacer(modifier = Modifier.height(16.dp))
                Text(
                    text = "Native Skeleton Connected (v\${BuildConfig.VERSION_NAME})",
                    color = TextPrimary,
                    fontSize = 14.sp
                )
            }
            errorMsg != null -> {
                Text(
                    text = errorMsg ?: "Error",
                    color = TextMuted,
                    fontSize = 14.sp
                )
                Spacer(modifier = Modifier.height(16.dp))
                Button(
                    onClick = { loadConfig() },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AccentTeal,
                        contentColor = Color(0xFF04171A)
                    )
                ) {
                    Text("Retry")
                }
            }
            else -> {
                CircularProgressIndicator(color = AccentTeal)
            }
        }
    }
}
`,
  );

  root.file(
    '.github/workflows/build.yml',
    `name: Build APK

on:
  workflow_dispatch:
  push:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.10.2

      - name: Decode keystore
        env:
          KEYSTORE_BASE64: \${{ secrets.KEYSTORE_BASE64 }}
        run: |
          if [ -z "$KEYSTORE_BASE64" ]; then
            echo "KEYSTORE_BASE64 secret is missing!"
            exit 1
          fi
          echo "$KEYSTORE_BASE64" | base64 --decode > "$RUNNER_TEMP/release-keystore.jks"

      - name: Build signed Release APK
        env:
          KEYSTORE_FILE: \${{ runner.temp }}/release-keystore.jks
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
        run: gradle assembleRelease --no-daemon

      - name: Verify APK signing SHA-256 fingerprint
        run: |
          APK_PATH="app/build/outputs/apk/release/app-release.apk"
          if [ ! -f "$APK_PATH" ]; then
            echo "Signed release APK not found at $APK_PATH"
            exit 1
          fi
          APKSIGNER=$(find "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -n 1)
          CERT_OUTPUT=$("$APKSIGNER" verify --print-certs "$APK_PATH")
          echo "$CERT_OUTPUT"
          EXPECTED="${EXPECTED_SHA256}"
          ACTUAL=$(echo "$CERT_OUTPUT" | grep -i "SHA-256 digest:" | head -n 1 | awk -F': ' '{print toupper($2)}' | sed 's/\\(..\\)/\\1:/g;s/:$//')
          ACTUAL_RAW=$(echo "$CERT_OUTPUT" | grep -i "SHA-256 digest:" | head -n 1 | awk -F': ' '{print toupper($2)}' | tr -d ' ')
          EXPECTED_RAW=$(echo "$EXPECTED" | tr -d ':')
          if [ "$ACTUAL_RAW" != "$EXPECTED_RAW" ]; then
            echo "SHA-256 mismatch! Expected $EXPECTED_RAW, got $ACTUAL_RAW"
            exit 1
          fi
          cp "$APK_PATH" "IMWBD-v2.0.0.apk"

      - name: Upload signed APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: IMWBD-v2.0.0.apk
          path: IMWBD-v2.0.0.apk
`,
  );

  root.file(
    'README.md',
    `# IMWBD Native Android App (Step 2)

## GitHub Actions দিয়ে Signed APK বানানোর ধাপ:

1. GitHub-এ একটি **Private** repository তৈরি করুন এবং এই ফোল্ডারের সব ফাইল upload / push করুন।
2. Repository-র **Settings > Secrets and variables > Actions** এ গিয়ে নিচের ৪টি Secret যোগ করুন:
   - \`KEYSTORE_BASE64\`: আপনার \`.jks\` / \`.keystore\` ফাইলটি base64 করে টেক্সট দিন (যেমন Linux/Mac-এ \`base64 -w0 your.jks\`)।
   - \`KEYSTORE_PASSWORD\`: Keystore পাসওয়ার্ড।
   - \`KEY_ALIAS\`: Key alias নাম।
   - \`KEY_PASSWORD\`: Key পাসওয়ার্ড।
3. **Actions** ট্যাবে গিয়ে **Build APK** ওয়ার্কফ্লো সিলেক্ট করে **Run workflow** চাপুন।
4. বিল্ড সবুজ হলে নিচ থেকে \`IMWBD-v2.0.0.apk\` ডাউনলোড করে ফোনে আগের অ্যাপের ওপর ইনস্টল করুন।
`,
  );

  return zip.generateAsync({ type: 'blob' });
}
