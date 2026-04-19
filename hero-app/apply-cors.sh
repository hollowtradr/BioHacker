#!/bin/bash

# Check if gsutil is installed
if ! command -v gsutil &> /dev/null; then
    echo "Error: gsutil command not found."
    echo "Please install the Google Cloud SDK from https://cloud.google.com/sdk/docs/install"
    echo "After installation, run 'gcloud init' to configure your account."
    exit 1
fi

# Firebase Storage bucket name - should match your Firebase project
BUCKET_NAME="biohacker-b1c03.appspot.com"

# Apply CORS settings from the cors.json file
echo "Applying CORS settings to bucket: $BUCKET_NAME"
gsutil cors set cors.json gs://$BUCKET_NAME

# Verify the settings were applied
echo "Verifying CORS settings..."
gsutil cors get gs://$BUCKET_NAME

echo "CORS settings applied successfully."
echo "Note: It may take up to 15 minutes for settings to propagate." 