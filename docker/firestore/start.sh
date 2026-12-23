# The data is read from the volume at start and written back when the container stops.
exec firebase emulators:start --only firestore --project demo-toronto-live --import=/data/export --export-on-exit=/data/export
