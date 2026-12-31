import assert from 'node:assert/strict';
import { it } from 'node:test';
import { captureFrame, focusLeaf, requestCamera, stopCamera, supportsNativeCamera } from '../lib/camera.ts';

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

it('focuses a displaced leaf but preserves centered, empty and split frames', () => {
  function image(green) {
    const data = new Uint8ClampedArray(256*256*4);
    for (let y=0;y<256;y++) for(let x=0;x<256;x++) {
      if (green(x,y)) data[(y*256+x)*4+1]=120;
    }
    const ctx = {getImageData:()=>({data}),drawImage:(_,x,y,w,h)=>{
      assert.ok(x>=0 && y>=0 && x+w<=256 && y+h<=256);
    }};
    return {width:256,height:256,getContext:()=>ctx};
  }
  assert.equal(focusLeaf(image((x,y)=>x<90 && y>115)),true);
  assert.equal(focusLeaf(image(x=>x>85 && x<170)),false);
  assert.equal(focusLeaf(image(()=>false)),false);
  assert.equal(focusLeaf(image(x=>x<60)),false);
});

it('distinguishes blocked permission, busy devices and missing cameras', async () => {
  const { cameraFailure } = await import('../lib/camera.ts');
  for (const name of ['NotAllowedError', 'SecurityError']) {
    assert.equal(cameraFailure(new DOMException('', name)), 'permission');
  }
  assert.equal(cameraFailure(new DOMException('', 'NotReadableError')), 'busy');
  assert.equal(cameraFailure(new DOMException('', 'NotFoundError')), 'unavailable');
  assert.equal(cameraFailure(undefined), 'unavailable');
});

it('aligns vertical texture on a folded maize leaf without cropping or rotating uniform light', async () => {
  const { prepareMaizeFrame } = await import('../lib/camera.ts');
  for (const [shade, vertical, expected] of [[true,true,true],[false,true,false],[true,false,false]]) {
    const data = new Uint8ClampedArray(256*256*4);
    for (let y=0;y<256;y++) for(let x=0;x<256;x++) {
      data[(y*256+x)*4+1]=(shade && x<128 ? 150 : 70) + (vertical ? x : y)%8;
    }
    const ops=[];
    const ctx={getImageData:()=>({data}),save:()=>ops.push('save'),translate:(...args)=>ops.push(args),
      rotate:angle=>ops.push(angle),drawImage:(_,x,y)=>ops.push([x,y]),restore:()=>ops.push('restore')};
    assert.equal(prepareMaizeFrame({width:256,height:256,getContext:()=>ctx}),expected);
    assert.deepEqual(ops,expected?['save',[256,0],Math.PI/2,[0,0],'restore']:[]);
  }
});

it('ends unanswered permission requests and cancels stale preview timers', async t => {
  const { watchCameraStartup } = await import('../lib/camera.ts');
  t.mock.timers.enable({apis:['setTimeout']});
  let calls = 0;
  const wait = hasStream => watchCameraStartup(hasStream, () => calls++);
  wait(false);
  t.mock.timers.tick(19_999);
  assert.equal(calls, 0);
  t.mock.timers.tick(1);
  assert.equal(calls, 1);
  const approved = wait(false);
  t.mock.timers.tick(16_000);
  approved();
  const ready = wait(true);
  t.mock.timers.tick(14_999);
  ready();
  t.mock.timers.tick(20_000);
  assert.equal(calls, 1);
  wait(true);
  t.mock.timers.tick(15_000);
  assert.equal(calls, 2);
});
