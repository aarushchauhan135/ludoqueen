package com.ludoqueen.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private PermissionRequest pendingAudioPermissionRequest;

    private final ActivityResultLauncher<String> audioPermissionLauncher = registerForActivityResult(
        new ActivityResultContracts.RequestPermission(),
        isGranted -> {
            PermissionRequest request = pendingAudioPermissionRequest;
            pendingAudioPermissionRequest = null;
            if (request == null || isFinishing() || isDestroyed()) {
                return;
            }
            runOnUiThread(() -> {
                if (isGranted) {
                    request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    request.deny();
                }
            });
        }
    );

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }

        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);

        getBridge().getWebView().setWebChromeClient(
            new BridgeWebChromeClient(getBridge()) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    if (request == null) {
                        return;
                    }

                    List<String> requested = Arrays.asList(request.getResources());
                    boolean wantsAudio = requested.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                    boolean wantsVideo = requested.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE);

                    if (!wantsAudio || wantsVideo) {
                        super.onPermissionRequest(request);
                        return;
                    }

                    if (
                        ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) ==
                        PackageManager.PERMISSION_GRANTED
                    ) {
                        runOnUiThread(() -> request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }));
                    } else {
                        if (pendingAudioPermissionRequest != null) {
                            pendingAudioPermissionRequest.deny();
                        }
                        pendingAudioPermissionRequest = request;
                        audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO);
                    }
                }

                @Override
                public void onPermissionRequestCanceled(PermissionRequest request) {
                    if (pendingAudioPermissionRequest == request) {
                        pendingAudioPermissionRequest = null;
                    }
                    super.onPermissionRequestCanceled(request);
                }
            }
        );
    }

    @Override
    public void onDestroy() {
        pendingAudioPermissionRequest = null;
        super.onDestroy();
    }
}
