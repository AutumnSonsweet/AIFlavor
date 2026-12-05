import { SAMPLES } from '../../src/samples/zh';

/**
 * Everyday texts written for this project in the way people actually type:
 * plain, specific, uneven. The tests use them as stand-ins for human writing.
 * The meter itself was fitted on real texts from before 2022, kept out of the repo.
 */
export const EXTRA_HUMAN: readonly string[] = [
  '这周主要在改登录页的 bug。周二发现验证码在部分安卓手机上收不到，查了两天，最后发现是短信模板里多了一个空格。周四上线了修复，目前还没有新的反馈。下周打算把注册流程也过一遍，顺便把旧的埋点删掉。',
  '这家面馆开在菜市场二楼，不好找，但是值得找。牛肉面汤很清，牛肉切得厚，辣椒油是自己炒的，香而不冲。老板话不多，看你吃得急会默默再加一勺汤。唯一的缺点是只开到下午两点，晚上想吃得等第二天。',
  '冰箱第二层的酸奶是我的，过期了，你别喝。阳台的衣服我帮你收了，叠好放你床上。明天我回家，周日晚上才回来，记得给绿萝浇水。钥匙在鞋柜上面那个小碗里。',
  '今天下班路上下了一场雨，没带伞，在地铁口站了十分钟。旁边一个小孩把雨衣脱下来要给他妈妈穿，他妈妈不要，两个人推来推去，最后雨停了。我笑出了声，被他们看了一眼，有点不好意思。回家煮了碗面，加了两个蛋。',
  '妈，我到了，路上挺顺的。宿舍有空调，室友是广东人，人很好，还分了我一包牛肉干。食堂比我想的便宜，一顿饭十二块钱就能吃得很饱。你跟爸别老熬夜看手机，我这边都好。',
  '小时候学自行车，是我爸在后面扶着。他说他一直扶着，其实早就松手了，我骑出去老远才发现，一回头就摔了。\n\n后来我教表妹骑车，也用了同一招。她摔得比我还狠，爬起来第一句话是：“你骗人。”我没法反驳，只好请她吃了一根冰棍。现在想想，这大概是我们家传下来的手艺。',
];

export const HUMAN_SAMPLES: readonly string[] = [...SAMPLES.map((s) => s.text), ...EXTRA_HUMAN];
