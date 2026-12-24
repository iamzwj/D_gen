export function maleUniformAccessory(seasonId) {
  const shirtOnly = /^(summer|pulin-long)/.test(seasonId);
  const base = `使用男款制服。领口只佩戴一条浅橙色行政长领带，禁止领花和蝴蝶结。`;
  return shirtOnly
    ? base + '领带自然垂在衬衫前，长度到腰带附近。'
    : base + '外套前襟自然合拢并扣好，领带位于衬衫与外套之间。只露出领结及胸前V形领口内的上半段；领带下半段和尖端必须被西装前襟遮住，收在衣服里面。冬季领带还须位于大衣内侧。禁止外套敞开导致整条领带外露，禁止领带压在西装或大衣外面，禁止浅橙色领带尖端露在腰腹部。';
}

export const DEFAULT_UNIFORM_POSE = 'standard';

export const UNIFORM_POSES = {
  standard: {
    value: 'standard',
    label: '标准直立',
    hint: '双臂自然垂放，端正稳重、百搭标准职业形象',
  },
  'hands-folded': {
    value: 'hands-folded',
    label: '腹前交叠',
    hint: '双手轻叠于腹前，亲切专业、服务礼仪感强，不遮挡胸标',
  },
  'arms-crossed': {
    value: 'arms-crossed',
    label: '商务抱胸',
    hint: '双臂自然环抱于中下胸处，干练自信、适合西装商务形象',
  },
  'hand-in-pocket': {
    value: 'hand-in-pocket',
    label: '单手插兜',
    hint: '单手自然轻插裤袋、另一手放松垂放，从容自然不拘谨',
  },
  'adjust-cuff': {
    value: 'adjust-cuff',
    label: '轻扶袖口',
    hint: '一手轻扶另一侧袖口，高级商务杂志肖像质感',
  },
};

const POLO_BUSINESSES = new Set(['研选家POLO衫', '万物云POLO衫', '万科物业小黄衫']);

export function availableUniformPoses({ uniformBusiness, gender } = {}) {
  const isVanke = uniformBusiness === '万科物业小黄衫';
  const isPolo = POLO_BUSINESSES.has(uniformBusiness);

  if (isVanke) {
    const keys = gender === 'male'
      ? ['standard', 'hands-folded', 'hand-in-pocket']
      : ['standard', 'hands-folded'];
    return keys.map(key => UNIFORM_POSES[key]);
  }
  if (isPolo) {
    return ['standard', 'hands-folded', 'hand-in-pocket'].map(key => UNIFORM_POSES[key]);
  }
  if (uniformBusiness === 'pulin') {
    const keys = gender === 'female'
      ? ['standard', 'hands-folded', 'arms-crossed', 'adjust-cuff']
      : ['standard', 'arms-crossed', 'hand-in-pocket', 'adjust-cuff'];
    return keys.map(key => UNIFORM_POSES[key]);
  }
  // 通用职业装（无性别选项，覆盖男女常见商务动作）
  return ['standard', 'arms-crossed', 'hand-in-pocket', 'hands-folded', 'adjust-cuff'].map(key => UNIFORM_POSES[key]);
}

export function resolveUniformPose(pose, context = {}) {
  const options = availableUniformPoses(context);
  return options.some(option => option.value === pose) ? pose : DEFAULT_UNIFORM_POSE;
}

export function uniformPoseLabel(pose) {
  return UNIFORM_POSES[pose]?.label || UNIFORM_POSES[DEFAULT_UNIFORM_POSE].label;
}

export function uniformPoseDirection(pose, { isPolo = false, isVanke = false } = {}) {
  if (pose === 'hands-folded') {
    if (isPolo) {
      return `服务礼仪站姿：双手在腹部正前自然轻柔交叠（一手轻搭另一手背于小腹前），双肩保持水平并正对镜头，面部平视镜头带亲切自然微笑；手臂与手掌完全位于胸线下方，绝不遮挡${isVanke ? '左右两处胸标布面' : '左胸胸标布面'}，上衣下摆自然平整垂在裤腰外。`;
    }
    return '亲和专业站姿：双手在腹部正前自然轻柔交叠，双肩自然放松并正对镜头，面部平视镜头带温和微笑；手臂保持在腰腹位置，完整露出领口、领带或领花。';
  }
  if (pose === 'arms-crossed') {
    return '商务干练站姿：双臂在中下胸至上腹位置自然环抱（一手轻搭对侧小臂外侧，姿态松弛自信不僵硬），身体可极微侧转但头脸保持正视镜头、眼神从容微带笑意；双臂环抱高度控制在胸口中下部，完整露出领口、领带结或领花，禁止耸肩或遮挡领口配饰。';
  }
  if (pose === 'hand-in-pocket') {
    if (isPolo) {
      return `轻松自信站姿：单手自然轻插同侧裤袋（手指自然没入裤袋，大拇指微露袋口外），另一侧手臂自然放松下垂于身侧，重心微倾显从容自然，头脸正视镜头、双肩基本水平；手臂远离胸口，${isVanke ? '左右两处胸标布面' : '左胸胸标布面'}平整完整无遮挡，上衣下摆自然垂在裤腰外、不得把衣摆塞进裤袋。`;
    }
    return '商务从容站姿：单手自然轻插同侧西裤口袋，另一侧手臂自然放松垂放身侧，身体姿态挺拔中带轻微松弛感，头脸正视镜头自信微笑，衬衫或西装前襟平整利落，领口配饰完整露出。';
  }
  if (pose === 'adjust-cuff') {
    return '轻商务肖像站姿：一手自然抬至腰腹上方轻扶另一侧手腕或袖口（如从容轻整袖口的状态），双肩舒展自然，头脸正视镜头淡定微笑；手臂高度保持在腰腹至下胸之间，完整露出领口配饰与服装正面版型。';
  }
  return '正面站立，双肩放松自然，双臂自然垂于身体两侧，姿态端正稳重。';
}
