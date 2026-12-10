# GRIT's own Capacitor plugin is found by name at runtime: keep it and its methods.
-keep class io.github.mail6heatler.grit.ApkUpdaterPlugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}
