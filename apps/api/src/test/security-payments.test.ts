import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CryptoService } from '../common/crypto.service';
import { resolveStreamingProvider } from '../streaming/streaming.provider';

describe('CricNexa API Security, Streaming & Payment Verification', () => {
  it('encrypts and decrypts RTMP stream keys with AES-256-GCM', () => {
    const crypto = new CryptoService();
    const secretKey = 'rtmp_secret_pune_cup_main_cam_2026';
    const encrypted = crypto.encrypt(secretKey);
    assert.notEqual(encrypted, secretKey);
    assert.equal(encrypted.split(':').length, 3);
    assert.equal(crypto.decrypt(encrypted), secretKey);
  });

  it('verifies HMAC-SHA256 Razorpay payment signatures with timing-safe equality', () => {
    const crypto = new CryptoService();
    const secret = 'rzp_test_secret_sample';
    const payload = 'order_ABC123|pay_XYZ789';
    const sig = crypto.hmacSha256(payload, secret);
    assert.equal(crypto.timingSafeEqual(sig, crypto.hmacSha256(payload, secret)), true);
    assert.equal(crypto.timingSafeEqual(sig, crypto.hmacSha256('order_ABC123|pay_TAMPERED', secret)), false);
  });

  it('honestly reports unconfigured streaming provider without faking URLs', async () => {
    delete process.env.STREAMING_PROVIDER;
    const provider = resolveStreamingProvider();
    const status = provider.getStatus();
    assert.equal(status.provider, 'unconfigured');
    assert.equal(status.configured, false);
    assert.ok(status.setupInstructions.length > 0);
    const provisioned = await provider.provisionSource('m1', 'Main Cam', 'PRO_RTMP');
    assert.equal(provisioned.playbackUrl, null);
    assert.equal(provisioned.streamKey, null);
  });
});
