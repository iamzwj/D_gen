import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_UNIFORM_POSE,
  availableUniformPoses,
  maleUniformAccessory,
  resolveUniformPose,
  uniformPoseDirection,
  uniformPoseLabel,
} from '../src/pulinUniformRules.js';

test('male outerwear hides lower tie while summer shirt keeps natural tie',()=>{
 for(const season of ['spring','spring-half','winter','winter-half'])assert.match(maleUniformAccessory(season),/下半段和尖端必须被西装前襟遮住/);
 for(const season of ['summer','summer-half']){assert.match(maleUniformAccessory(season),/衬衫前/);assert.doesNotMatch(maleUniformAccessory(season),/扣好/);}
});

test('availableUniformPoses filters poses by business and gender and protects polo chest badges', () => {
  const vankeFemale = availableUniformPoses({ uniformBusiness: '万科物业小黄衫', gender: 'female' }).map(p => p.value);
  assert.deepEqual(vankeFemale, ['standard', 'hands-folded']);

  const vankeMale = availableUniformPoses({ uniformBusiness: '万科物业小黄衫', gender: 'male' }).map(p => p.value);
  assert.deepEqual(vankeMale, ['standard', 'hands-folded', 'hand-in-pocket']);

  const yanxuan = availableUniformPoses({ uniformBusiness: '研选家POLO衫' }).map(p => p.value);
  assert.equal(yanxuan.includes('arms-crossed'), false);
  assert.equal(yanxuan.includes('hands-folded'), true);

  const pulinFemale = availableUniformPoses({ uniformBusiness: 'pulin', gender: 'female' }).map(p => p.value);
  assert.deepEqual(pulinFemale, ['standard', 'hands-folded', 'arms-crossed', 'adjust-cuff']);

  const pulinMale = availableUniformPoses({ uniformBusiness: 'pulin', gender: 'male' }).map(p => p.value);
  assert.deepEqual(pulinMale, ['standard', 'arms-crossed', 'hand-in-pocket', 'adjust-cuff']);

  const generic = availableUniformPoses({ uniformBusiness: 'generic' }).map(p => p.value);
  assert.equal(generic.includes('arms-crossed'), true);
  assert.equal(generic.includes('hand-in-pocket'), true);
  assert.equal(generic.includes('hands-folded'), true);
});

test('resolveUniformPose falls back safely and directions enforce badge and collar clearance', () => {
  assert.equal(resolveUniformPose('arms-crossed', { uniformBusiness: '研选家POLO衫' }), DEFAULT_UNIFORM_POSE);
  assert.equal(resolveUniformPose('hands-folded', { uniformBusiness: '万科物业小黄衫', gender: 'female' }), 'hands-folded');
  assert.equal(uniformPoseLabel('arms-crossed'), '商务抱胸');
  assert.equal(uniformPoseLabel('unknown'), '标准直立');

  assert.match(uniformPoseDirection('hands-folded', { isPolo: true, isVanke: true }), /左右两处胸标布面/);
  assert.match(uniformPoseDirection('hand-in-pocket', { isPolo: true, isVanke: false }), /不得把衣摆塞进裤袋/);
  assert.match(uniformPoseDirection('arms-crossed', { isPolo: false }), /完整露出领口/);
});
