package io.github.mail6heatler.grit;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The little bits of the phone's own shell that GRIT has to colour itself (see
 * src/lib/shell.ts). GRIT draws edge to edge, so the status and navigation bars sit over
 * GRIT's colours and Android cannot tell whether its icons should be light or dark: over
 * the teal launch screen they must be light, over a light page dark. No plugin needed for
 * it — three lines of androidx, which the app already depends on.
 */
@CapacitorPlugin(name = "GritShell")
public class ShellPlugin extends Plugin {

    @PluginMethod
    public void setStatusBar(PluginCall call) {
        // "light" icons mean a dark background behind them, which is the opposite of what
        // the appearance flags are named after.
        final boolean lightBackground = !"light".equals(call.getString("icons", "dark"));
        getActivity()
            .runOnUiThread(() -> {
                WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
                    getActivity().getWindow(),
                    getActivity().getWindow().getDecorView()
                );
                bars.setAppearanceLightStatusBars(lightBackground);
                bars.setAppearanceLightNavigationBars(lightBackground);
                call.resolve();
            });
    }
}
