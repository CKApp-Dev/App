const { withPodfile } = require('expo/config-plugins');

const ANCHOR = 'post_install do |installer|';
const BEGIN = '    # @generated begin ck-app-pod-deployment-target';
const END = '    # @generated end ck-app-pod-deployment-target';
const RAISE_DEPLOYMENT_TARGETS = `${BEGIN}
    min_ios = Helpers::Constants.min_ios_version_supported
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        current = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current && Gem::Version.new(current) < Gem::Version.new(min_ios)
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios
        end
      end
    end
${END}`;

// React Native raises each pod's own target to its minimum iOS version, but not
// the resource bundle targets CocoaPods adds beside them. Those keep the
// podspec's target (SDWebImage's bundle says 9.0), and Xcode 27 refuses to
// build anything below 15.0. Apply the same floor to every Pods target.
module.exports = function withIosPodDeploymentTarget(config) {
  return withPodfile(config, (modConfig) => {
    const contents = modConfig.modResults.contents;
    const start = contents.indexOf(BEGIN);
    const end = contents.indexOf(END);

    if (start === -1 && end === -1) {
      const anchor = contents.indexOf(ANCHOR);
      if (anchor === -1 || contents.indexOf(ANCHOR, anchor + 1) !== -1) {
        throw new Error('CK APP pod deployment target needs exactly one post_install block in ios/Podfile.');
      }
      const insertAt = anchor + ANCHOR.length;
      modConfig.modResults.contents =
        contents.slice(0, insertAt) + `\n${RAISE_DEPLOYMENT_TARGETS}\n` + contents.slice(insertAt).replace(/^\n/, '');
    } else if (start === -1 || end < start) {
      throw new Error('Incomplete CK APP pod deployment target block in ios/Podfile.');
    } else {
      modConfig.modResults.contents =
        contents.slice(0, start) + RAISE_DEPLOYMENT_TARGETS + contents.slice(end + END.length);
    }

    return modConfig;
  });
};
