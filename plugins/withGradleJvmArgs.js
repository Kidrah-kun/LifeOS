const { withGradleProperties } = require("@expo/config-plugins");

// THE ROOT CAUSE (finally found):
// react-native-reanimated, react-native-worklets, react-native-screens,
// and expo-modules-core ALL define a reactNativeArchitectures() function
// that reads the "reactNativeArchitectures" Gradle property:
//
//   def reactNativeArchitectures() {
//     def value = project.getProperties().get("reactNativeArchitectures")
//     return value ? value.split(",") : ["armeabi-v7a", "x86", "x86_64", "arm64-v8a"]
//   }
//
// When the property is NOT set → they default to ALL 4 ABIs → 4x C++ compile → OOM
// When the property IS set     → they use only those ABIs → 1x C++ compile → success
//
// The fix: set reactNativeArchitectures=arm64-v8a in gradle.properties.
// This is the OFFICIAL React Native mechanism for controlling ABI compilation.
// Source: https://reactnative.dev/docs/signed-apk-android#enabling-gradle-properties

module.exports = function withGradleJvmArgs(config) {
  return withGradleProperties(config, (config) => {
    // 1. THE CRITICAL FIX: Limit ALL native library C++ compilation to arm64-v8a only.
    //    This single property is read by reanimated, worklets, screens, expo-modules-core.
    config.modResults = config.modResults.filter(
      (item) => item.key !== "reactNativeArchitectures"
    );
    config.modResults.push({
      type: "property",
      key: "reactNativeArchitectures",
      value: "arm64-v8a",
    });

    // 2. Give Gradle JVM 4GB RAM (needed for Kotlin + R8 minification)
    config.modResults = config.modResults.filter(
      (item) => item.key !== "org.gradle.jvmargs"
    );
    config.modResults.push({
      type: "property",
      key: "org.gradle.jvmargs",
      value: "-Xmx4096m -XX:MaxMetaspaceSize=1024m",
    });

    // 3. Limit parallel workers so total memory stays within EAS 8GB limit
    config.modResults = config.modResults.filter(
      (item) => item.key !== "org.gradle.workers.max"
    );
    config.modResults.push({
      type: "property",
      key: "org.gradle.workers.max",
      value: "1",
    });

    // 4. Compile Kotlin inside Gradle daemon (no separate JVM process spawned)
    config.modResults = config.modResults.filter(
      (item) => item.key !== "kotlin.compiler.execution.strategy"
    );
    config.modResults.push({
      type: "property",
      key: "kotlin.compiler.execution.strategy",
      value: "in-process",
    });

    return config;
  });
};
