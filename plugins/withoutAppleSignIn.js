/**
 * Ad-hoc-build (oud team, eigen profiel zonder Sign in with Apple-capability): verwijder het
 * applesignin-entitlement. expo-apple-authentication wordt door Expo automatisch toegepast zodra het
 * geïnstalleerd is, dus weglaten uit de plugins-lijst is niet genoeg.
 */
const { withEntitlementsPlist } = require('expo/config-plugins');

function withoutAppleSignIn(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['com.apple.developer.applesignin'];
    return c;
  });
}

module.exports = withoutAppleSignIn;
