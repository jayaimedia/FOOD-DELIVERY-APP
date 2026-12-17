# OORILO Android test app

A shell that opens https://oorilo.in, so it updates whenever the site does. GitHub builds it
(`.github/workflows/android.yml`); run it from the Actions tab and download `oorilo-test-apk`.

It is a debug build for testing, not for the Play Store: each build is signed with a new key, so
uninstall the old app before installing a newer one. During a delivery the rider's location keeps being shared with the screen off, with a notification showing (not yet tried on a phone).
