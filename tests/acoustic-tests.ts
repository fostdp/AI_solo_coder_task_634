/**
 * 水声传播模拟器测试用例
 */

import { calculateBottomReflectionLoss, calculateThorpAbsorption, calculateAcoustics } from '../shared/acoustics';
import { BOTTOM_ACOUSTIC_PARAMS, DEFAULT_OCEAN_PARAMS, SIMULATION_CONFIG } from '../shared/defaults';
import type { OceanParams } from '../shared/types';

interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  detail?: string;
}

interface TestSuite {
  name: string;
  tests: TestResult[];
  summary: { passed: number; failed: number; total: number };
}

function testBottomReflectionLoss(): TestSuite {
  const tests: TestResult[] = [];

  tests.push({
    name: '泥底反射损失应大于沙底',
    passed: false,
    expected: '泥底损失 > 沙底损失',
    actual: '',
    detail: '底质反射损失应与底质声学参数相关联',
  });

  tests.push({
    name: '岩底反射损失应最小',
    passed: false,
    expected: '岩底损失 < 砾底 < 砂底 < 泥底 < 粉砂',
    actual: '',
  });

  tests.push({
    name: '正入射角反射损失应大于掠入射',
    passed: false,
    expected: '垂直入射损失 > 掠入射损失',
    actual: '',
  });

  const sandParams: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    bottomType: 'sand',
    bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.sand,
  };

  const mudParams: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    bottomType: 'mud',
    bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.mud,
  };

  const rockParams: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    bottomType: 'rock',
    bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.rock,
  };

  const gravelParams: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    bottomType: 'gravel',
    bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.gravel,
  };

  const siltParams: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    bottomType: 'silt',
    bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.silt,
  };

  const testAngle = Math.PI / 4;
  const testFreq = 1000;

  const sandLoss = calculateBottomReflectionLoss(sandParams, testAngle, testFreq);
  const mudLoss = calculateBottomReflectionLoss(mudParams, testAngle, testFreq);
  const rockLoss = calculateBottomReflectionLoss(rockParams, testAngle, testFreq);
  const gravelLoss = calculateBottomReflectionLoss(gravelParams, testAngle, testFreq);
  const siltLoss = calculateBottomReflectionLoss(siltParams, testAngle, testFreq);

  tests[0].actual = `沙底: ${sandLoss.toFixed(2)}dB, 泥底: ${mudLoss.toFixed(2)}dB`;
  tests[0].passed = mudLoss > sandLoss;
  if (!tests[0].passed) {
    tests[0].detail = `失败: 泥底反射损失(${mudLoss.toFixed(2)}dB) 应大于 沙底(${sandLoss.toFixed(2)}dB)`;
  }

  const orderCorrect = rockLoss < gravelLoss && gravelLoss < sandLoss && sandLoss < mudLoss && mudLoss < siltLoss;
  tests[1].actual = `岩底:${rockLoss.toFixed(2)}dB, 砾底:${gravelLoss.toFixed(2)}dB, 砂底:${sandLoss.toFixed(2)}dB, 泥底:${mudLoss.toFixed(2)}dB, 粉砂:${siltLoss.toFixed(2)}dB`;
  tests[1].passed = orderCorrect;
  if (!tests[1].passed) {
    tests[1].detail = '失败: 底质反射损失顺序不正确';
  }

  const normalIncidence = calculateBottomReflectionLoss(sandParams, 0, testFreq);
  const grazingIncidence = calculateBottomReflectionLoss(sandParams, Math.PI / 2 - 0.01, testFreq);
  tests[2].actual = `垂直入射: ${normalIncidence.toFixed(2)}dB, 掠入射: ${grazingIncidence.toFixed(2)}dB`;
  tests[2].passed = normalIncidence > grazingIncidence;
  if (!tests[2].passed) {
    tests[2].detail = `失败: 垂直入射损失(${normalIncidence.toFixed(2)}dB) 应大于 掠入射(${grazingIncidence.toFixed(2)}dB)`;
  }

  const passed = tests.filter(t => t.passed).length;
  return {
    name: '底质反射损失测试',
    tests,
    summary: { passed, failed: tests.length - passed, total: tests.length },
  };
}

function testFrequencyAbsorption(): TestSuite {
  const tests: TestResult[] = [];

  tests.push({
    name: '10kHz吸收损失应大于1kHz',
    passed: false,
    expected: '10kHz损失 > 1kHz损失',
    actual: '',
    detail: 'Thorp公式预测高频吸收更大',
  });

  tests.push({
    name: '吸收损失随距离线性增加',
    passed: false,
    expected: '10km损失 ≈ 2 × 5km损失',
    actual: '',
  });

  tests.push({
    name: '5kHz吸收应在1-10kHz之间',
    passed: false,
    expected: '1kHz损失 < 5kHz损失 < 10kHz损失',
    actual: '',
  });

  const dist = 5000;
  const loss1k = calculateThorpAbsorption(1000, dist);
  const loss5k = calculateThorpAbsorption(5000, dist);
  const loss10k = calculateThorpAbsorption(10000, dist);

  tests[0].actual = `1kHz: ${loss1k.toFixed(4)}dB, 10kHz: ${loss10k.toFixed(4)}dB`;
  tests[0].passed = loss10k > loss1k;
  if (!tests[0].passed) {
    tests[0].detail = `失败: 10kHz吸收(${loss10k.toFixed(4)}dB) 应大于 1kHz(${loss1k.toFixed(4)}dB)`;
  }

  const loss5km = calculateThorpAbsorption(1000, 5000);
  const loss10km = calculateThorpAbsorption(1000, 10000);
  const ratio = loss10km / loss5km;
  tests[1].actual = `5km: ${loss5km.toFixed(4)}dB, 10km: ${loss10km.toFixed(4)}dB, 比值: ${ratio.toFixed(2)}`;
  tests[1].passed = Math.abs(ratio - 2) < 0.1;
  if (!tests[1].passed) {
    tests[1].detail = `失败: 10km/5km比值(${ratio.toFixed(2)}) 应接近2`;
  }

  tests[2].actual = `1kHz:${loss1k.toFixed(4)}dB, 5kHz:${loss5k.toFixed(4)}dB, 10kHz:${loss10k.toFixed(4)}dB`;
  tests[2].passed = loss1k < loss5k && loss5k < loss10k;
  if (!tests[2].passed) {
    tests[2].detail = '失败: 吸收损失未随频率单调增加';
  }

  const passed = tests.filter(t => t.passed).length;
  return {
    name: '频率吸收损失测试',
    tests,
    summary: { passed, failed: tests.length - passed, total: tests.length },
  };
}

function testQuantitativeData(): TestSuite {
  const tests: TestResult[] = [];

  tests.push({
    name: '声场计算结果应包含定量数据',
    passed: false,
    expected: 'quantitativeData 不为空',
    actual: '',
  });

  tests.push({
    name: '传播损失应在合理范围内',
    passed: false,
    expected: 'minTL > 0, maxTL <= 120, avgTL 在范围内',
    actual: '',
  });

  tests.push({
    name: '声源深度传播损失曲线应包含数据',
    passed: false,
    expected: 'tlAtSourceDepth 长度 >= gridResolution',
    actual: '',
  });

  tests.push({
    name: '多深度传播损失数据应完整',
    passed: false,
    expected: 'tlAtSelectedDepths 包含5个深度',
    actual: '',
  });

  tests.push({
    name: '声影区数据应被正确识别',
    passed: false,
    expected: 'shadowZones 数组存在',
    actual: '',
  });

  tests.push({
    name: '快照应包含完整定量数据',
    passed: false,
    expected: 'transmissionLoss 网格数据完整',
    actual: '',
  });

  const params: OceanParams = {
    ...DEFAULT_OCEAN_PARAMS,
    frequency: 1000,
  };

  const result = calculateAcoustics(params);

  tests[0].actual = result.quantitativeData ? '存在' : '缺失';
  tests[0].passed = result.quantitativeData !== undefined && result.quantitativeData !== null;
  if (!tests[0].passed) {
    tests[0].detail = '失败: 计算结果缺少 quantitativeData 字段';
  }

  const qd = result.quantitativeData;
  tests[1].actual = `minTL:${qd.minTL.toFixed(1)}dB, maxTL:${qd.maxTL.toFixed(1)}dB, avgTL:${qd.avgTL.toFixed(1)}dB`;
  tests[1].passed = qd.minTL >= 0 && qd.maxTL <= 120 && qd.avgTL > 0 && qd.avgTL < 100;
  if (!tests[1].passed) {
    tests[1].detail = `失败: 传播损失值超出预期范围`;
  }

  tests[2].actual = `tlAtSourceDepth长度: ${qd.tlAtSourceDepth.length}, 期望: ${SIMULATION_CONFIG.gridResolution + 1}`;
  tests[2].passed = qd.tlAtSourceDepth.length >= SIMULATION_CONFIG.gridResolution;
  if (!tests[2].passed) {
    tests[2].detail = '失败: 声源深度传播损失数据点不足';
  }

  tests[3].actual = `深度数量: ${qd.tlAtSelectedDepths.length}`;
  tests[3].passed = qd.tlAtSelectedDepths.length === 5;
  if (!tests[3].passed) {
    tests[3].detail = `失败: 多深度TL数据应包含5个深度，实际${qd.tlAtSelectedDepths.length}个`;
  }

  tests[4].actual = `shadowZones数量: ${result.shadowZones?.length || 0}`;
  tests[4].passed = result.shadowZones !== undefined;
  if (!tests[4].passed) {
    tests[4].detail = '失败: 声影区数据缺失';
  }

  const tlGrid = result.transmissionLoss;
  tests[5].actual = `TL网格: ${tlGrid.length} × ${tlGrid[0]?.length || 0}`;
  tests[5].passed = tlGrid.length >= SIMULATION_CONFIG.depthResolution && 
                    tlGrid[0].length >= SIMULATION_CONFIG.gridResolution;
  if (!tests[5].passed) {
    tests[5].detail = '失败: 传播损失网格数据不完整';
  }

  const passed = tests.filter(t => t.passed).length;
  return {
    name: '定量数据完整性测试',
    tests,
    summary: { passed, failed: tests.length - passed, total: tests.length },
  };
}

function runAllTests(): void {
  console.log('\n' + '='.repeat(70));
  console.log('水声传播模拟器 - 自动化测试报告');
  console.log('='.repeat(70));
  console.log(`测试时间: ${new Date().toLocaleString('zh-CN')}`);
  console.log('='.repeat(70));

  const suites: TestSuite[] = [
    testBottomReflectionLoss(),
    testFrequencyAbsorption(),
    testQuantitativeData(),
  ];

  let totalPassed = 0;
  let totalFailed = 0;
  let totalTests = 0;
  const failedTests: { suite: string; test: TestResult }[] = [];

  for (const suite of suites) {
    console.log('\n');
    console.log('┌' + '─'.repeat(68) + '┐');
    console.log(`│  ${suite.name.padEnd(65)}│`);
    console.log('├' + '─'.repeat(68) + '┤');

    for (const test of suite.tests) {
      const status = test.passed ? '✓ PASS' : '✗ FAIL';
      const statusColor = test.passed ? '\x1b[32m' : '\x1b[31m';
      const resetColor = '\x1b[0m';
      
      console.log(`│  ${statusColor}${status}${resetColor}  ${test.name}`);
      console.log(`│     期望: ${test.expected}`);
      console.log(`│     实际: ${test.actual}`);
      if (test.detail) {
        console.log(`│     说明: ${test.detail}`);
      }
      console.log('│');

      if (!test.passed) {
        failedTests.push({ suite: suite.name, test });
      }
    }

    console.log('├' + '─'.repeat(68) + '┤');
    const summaryText = `通过: ${suite.summary.passed}/${suite.summary.total}  失败: ${suite.summary.failed}`;
    const suitePassed = suite.summary.failed === 0;
    const suiteColor = suitePassed ? '\x1b[32m' : '\x1b[31m';
    const reset = '\x1b[0m';
    console.log(`│  ${suiteColor}${summaryText.padEnd(65)}${reset}│`);
    console.log('└' + '─'.repeat(68) + '┘');

    totalPassed += suite.summary.passed;
    totalFailed += suite.summary.failed;
    totalTests += suite.summary.total;
  }

  console.log('\n');
  console.log('='.repeat(70));
  console.log('测试总结');
  console.log('='.repeat(70));
  console.log(`总测试数: ${totalTests}`);
  console.log(`通过: ${totalPassed}  (${((totalPassed / totalTests) * 100).toFixed(1)}%)`);
  console.log(`失败: ${totalFailed}  (${((totalFailed / totalTests) * 100).toFixed(1)}%)`);

  if (failedTests.length > 0) {
    console.log('\n');
    console.log('='.repeat(70));
    console.log('失败用例明细');
    console.log('='.repeat(70));
    failedTests.forEach((item, index) => {
      console.log(`\n${index + 1}. [${item.suite}] ${item.test.name}`);
      console.log(`   期望: ${item.test.expected}`);
      console.log(`   实际: ${item.test.actual}`);
      if (item.test.detail) {
        console.log(`   原因: ${item.test.detail}`);
      }
    });
  }

  console.log('\n');
  if (totalFailed === 0) {
    console.log('\x1b[32m✓ 所有测试通过!\x1b[0m');
  } else {
    console.log(`\x1b[31m✗ 有 ${totalFailed} 个测试失败\x1b[0m`);
  }
  console.log('='.repeat(70) + '\n');

  process.exit(totalFailed > 0 ? 1 : 0);
}

runAllTests();
