package io.github.mail6heatler.grit;

import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Android's start screen leaves the instant GRIT can draw, with no animation of its
        // own. From Android 12 the default exit zooms and fades the icon out while GRIT's
        // identical dumbbell sits still behind it, and that mismatch is the flick. Below 12
        // the start screen has no exit animation to turn off.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSplashScreen().setOnExitAnimationListener(view -> view.remove());
        }
        // GRIT's own plugin: downloads a new version from GitHub Releases and opens the installer.
        registerPlugin(ApkUpdaterPlugin.class);
        // The status and navigation bar icons, which GRIT colours itself (src/lib/shell.ts).
        registerPlugin(ShellPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
