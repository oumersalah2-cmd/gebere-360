import assert from 'node:assert/strict';
import { it } from 'node:test';
import { captureFrame, requestCamera, stopCamera, supportsNativeCamera } from '../lib/camera.ts';

it('requests the rear camera when available without microphone permission', async () => {
  const stream = {};
  const media = { getUserMedia(options) {
    assert.equal(options.audio, false);
    assert.deepEqual(options.video.facingMode, {ideal:'environment'});
    return Promise.resolve(stream);
  }};
  assert.equal(await requestCamera(media), stream);
  assert.throws(() => requestCamera(undefined), /unavailable/);
  await assert.rejects(requestCamera({getUserMedia: () => Promise.reject(new DOMException('Denied','NotAllowedError'))}), {name:'NotAllowedError'});
});

it('captures only a ready frame and preserves portrait and landscape proportions', () => {
  for (const [width,height,w,h] of [[1920,1080,1280,720],[1080,1920,720,1280],[640,480,640,480]]) {
    const video = {videoWidth: width, videoHeight: height, readyState: 1};
    const canvas = {
      getContext: () => ({drawImage: (...args) => assert.deepEqual(args, [video,0,0,w,h])}),
      toDataURL: type => 'data:' + type + ';base64,AA==',
    };
    assert.equal(captureFrame(video,canvas),null);
    video.readyState = 4;
    assert.equal(captureFrame(video,canvas),'data:image/jpeg;base64,AA==');
    assert.deepEqual([canvas.width,canvas.height],[w,h]);
  }
});

it('releases every camera track and tolerates cancellation before permission', () => {
  let stopped = 0;
  stopCamera(null);
  stopCamera({getTracks: () => [1,2].map(() => ({stop: () => stopped++}))});
  assert.equal(stopped, 2);
});

it('sends the visible center square for maize in either orientation without upscaling', () => {
  for (const [width,height,x,y,side,output] of [
    [1920,1080,420,0,1080,256], [1080,1920,0,420,1080,256], [200,200,0,0,200,200],
  ]) {
    const video = {videoWidth:width, videoHeight:height, readyState:4};
    const canvas = {
      getContext: () => ({drawImage: (...args) => assert.deepEqual(args,
        [video,x,y,side,side,0,0,output,output])}),
      toDataURL: type => 'data:' + type + ';base64,AA==',
    };
    assert.ok(captureFrame(video,canvas,'Maize'));
    assert.deepEqual([canvas.width,canvas.height],[output,output]);
  }
});

it('opens the system camera only on supported phones and tablets', () => {
  const input = {capture:'environment'};
  for (const agent of ['iPhone','Android','Macintosh']) {
    assert.equal(supportsNativeCamera(input, agent, 5), true);
  }
  assert.equal(supportsNativeCamera({}, 'Android', 5), false);
  assert.equal(supportsNativeCamera(input, 'Macintosh', 0), false);
  assert.equal(supportsNativeCamera(input, 'Windows', 5), false);
});

it('lets a desktop webcam choose its own resolution without requesting audio', () => {
  requestCamera({getUserMedia: options => assert.deepEqual(options, {audio:false,video:true})}, false);
});
