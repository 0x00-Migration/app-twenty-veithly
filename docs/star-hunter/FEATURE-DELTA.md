# 四项新增工具：申报边界与复做方法

对照基线是 `upstream.lock.json` 固定的 Twenty 社区版 `v0.32.0`，
提交 `9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`。
下面区分上游已有基础能力和本仓库新增的计算、检查及文件流程；不是把
上游的 CSV 导出、任务创建、商机看板重新命名后申报，也不声称审计了所有
较新 Twenty 版本。计分以主办方对最终提交的验收为准。

## 新增内容及上游对照

| 工具 | 沿用的上游能力，不作为新增项 | 本仓库新增、可单独验证的部分 |
| --- | --- | --- |
| 核心快照与变化审阅 | 上游 `modules/action-menu/hooks/useExportRecordData.ts` 已生成记录 CSV，保留字段和关系 ID。 | `loadEssentials` 跨公司、联系人、商机分页读取，携带自定义文本元数据；`compareSnapshots` 校验工作区、格式和唯一 ID，比较新增、逐字段变化及当前活跃快照中缺失的记录；通过原生文件选择器保存和打开 JSON。 |
| 分币种加权收入情景 | 上游商机已有金额、币种和阶段字段。 | `forecast` 按用户保存的阶段概率，用整数微单位计算并按币种分组，列出排除项；本机持久保存假设和可核对的报告，不隐式换汇。 |
| 逾期及长期未更新商机跟进 | 上游已有任务和 TaskTarget 关系；这些基本 CRUD 本身不是新增功能。 | `followups` 计算逾期/长期未更新工作清单，排除 CUSTOMER；`createFollowupTask` 对每个商机保存稳定任务/关系 ID，重复调用只复用已确认对象，冲突拒绝，已有任务到期时间不被重写。 |
| 跨对象关系检查 | 上游已有公司、联系人及商机的关系选择器。 | `relationshipAudit` 对当前完整活跃快照检查未解析关系、缺少关系及联系人与商机公司不一致，输出只读问题清单和本地报告，不自动修复或删除。 |

实现入口：[界面与原生文件流程](../../src/dopame/DopameTools.tsx)、
[计算与真实业务调用](../../src/dopame/insights.mjs)。
纯逻辑回归位于 [dopame-insights.test.mjs](../../tests/dopame-insights.test.mjs)；
真实 API 集成位于 [test-dopame-tools.mjs](../../scripts/test-dopame-tools.mjs)；
真实窗口及保存文件检查位于 [ui-tools.mjs](../../scripts/qa/ui-tools.mjs)。

## 评测操作与观察点

正常登录自己的测试工作区，打开 **Dopame tools → Load workspace data**。
仅使用合成测试数据；准备工作与实际界面操作在证据中分别标记。

1. **Snapshot：** 保存一次快照，再立即比较，结果应无变化；修改一条
   测试公司名称并重新加载，再打开旧快照比较，应只列出相应记录和变化字段。
   换工作区的文件、重复 ID 或不合法结构须拒绝。保存差异后检查文件内容，
   不能只凭“保存成功”消息判断。
2. **Forecast：** 准备 MEETING 阶段 USD 120 和 PROPOSAL 阶段 EUR 80，
   将概率分别设为 60% 和 75%，应分别得到 USD 72 与 EUR 60，不能合并成
   一个币种。保存假设和报告，整应用退出再开后核对假设仍在。
3. **Follow-ups：** 对一条符合过期/未更新条件的测试商机创建跟进任务，
   再点一次，检查返回同一任务及关系 ID；去 Tasks/关联记录确认实际存在。
   完整服务重启后核对只有原来的一条任务和关系。
4. **Relationships：** 用正常编辑控件让测试商机及其联系人属于不同公司，
   重新加载应出现公司不一致提示；保存报告，并确认检查没有改动原记录。

`860be07` 发布包已完成四项工具的原生窗口复验。查看[操作与重启日志](evidence/release-860be07/native/suite.txt)、
[文件保存回执](evidence/release-860be07/native/tools-file-receipts.json)、[分币种结果](evidence/release-860be07/native/tool-forecast.json)、
[快照差异](evidence/release-860be07/native/tool-core-changes.json)、[跟进任务关系](evidence/release-860be07/native/followup-task-receipt.json)和[关系报告](evidence/release-860be07/native/tool-relationship-audit.json)。

## 限制与数据保护

快照只包含三个核心对象及自定义 TEXT 字段，不是数据库备份，没有恢复功能。
它不导出账号令牌或附件，但会包含选定 CRM 记录的业务资料，例如联系人邮箱；
真实快照应由用户在本机妥善保管，不应提交到公开仓库。每对象上限 5000 条、
文件上限 20 MiB，超限拒绝部分输出；多页读取期间的并发修改并非事务快照。

加权金额是明确假设下的情景，不是承诺或机器学习预测；无效金额、币种、
非标准阶段会列入排除项。跟进去重仅在当前本机持久 ID 范围内成立，不承诺
跨设备全局去重。快照中缺失关系可能源于权限、删除或有意留空，报告不替人
决定业务修复，也不自动发邮件、联系客户或修改公司关系。
