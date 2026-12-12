// Xcode 27 refuses to build a target whose minimum iOS is older than the oldest
// it supports (15.0); earlier versions only warned. React Native lifts the pods'
// own targets to the app's minimum, but not the resource bundles CocoaPods
// creates next to them, and RevenueCat and AsyncStorage still declare iOS 13
// there. This adds a step to the generated Podfile that lifts every pod target
// below the app's minimum up to it.
const { withPodfile } = require('expo/config-plugins');

const MARKER = '# Added by plugins/with-pod-deployment-target.js';
const POST_INSTALL = /^([ \t]*)post_install do \|installer\|[ \t]*$/m;

const STEP = [
  MARKER,
  'minimum_ios = installer.aggregate_targets.map { |aggregate| aggregate.platform.deployment_target }.min',
  'installer.pods_project.targets.each do |pod_target|',
  '  pod_target.build_configurations.each do |build_configuration|',
  "    declared = build_configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET']",
  '    next if declared.nil? || Pod::Version.new(declared) >= minimum_ios',
  "    build_configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = minimum_ios.to_s",
  '  end',
  'end',
];

/**
 * @param {string} podfile The contents of the generated Podfile.
 * @returns {string} The same Podfile with the step added once.
 */
function raisePodDeploymentTargets(podfile) {
  if (podfile.includes(MARKER)) {
    return podfile;
  }

  const match = POST_INSTALL.exec(podfile);
  if (!match) {
    throw new Error(
      'with-pod-deployment-target: the Podfile has no `post_install do |installer|` block to extend.',
    );
  }

  const indent = `${match[1]}  `;
  const end = match.index + match[0].length;
  const step = STEP.map((line) => `${indent}${line}`).join('\n');
  return `${podfile.slice(0, end)}\n${step}\n${podfile.slice(end)}`;
}

function withPodDeploymentTarget(config) {
  return withPodfile(config, (podfileConfig) => {
    podfileConfig.modResults.contents = raisePodDeploymentTargets(podfileConfig.modResults.contents);
    return podfileConfig;
  });
}

module.exports = withPodDeploymentTarget;
module.exports.raisePodDeploymentTargets = raisePodDeploymentTargets;
