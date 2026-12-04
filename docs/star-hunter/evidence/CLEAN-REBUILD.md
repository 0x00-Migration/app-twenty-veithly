# 干净源码复建记录

## `3bc15bef64c90a1d0df068a32f15b2e51e25e3a5`

2026-12-04，从该提交的 `git archive` 导出到新建目录，不拷贝工作区中的
`node_modules/`、`build/`、`vendor/`、`public/` 或 `.acde/`。构建机依赖与镜像版本固定在 `upstream.lock.json`。

```sh
sh scripts/verify-clean-source.sh 3bc15bef64c90a1d0df068a32f15b2e51e25e3a5 --build-only
```

已观察到：冻结 Bun/Yarn 安装完成，固定原生服务重新导出，社区源码准备完成，
真实上游前端与统一后端构建成功，元数据缓存回归通过，acdev 1.2.3 的 Linux 检查、打包和载荷审计通过。
该次载荷审计为 54,734 个文件、3,095 个包内链接。最终命令退出码为 0，结尾为：

```text
PASS clean source build-only verification (business flows not executed): 3bc15bef64c90a1d0df068a32f15b2e51e25e3a5
```

本次是 **build-only**，没有运行注册、CRM 写入、UI、看板拖放或 CSV 验收，不得把它记为业务测试通过。
上游仍有 peer dependency、Rollup 注释和大 chunk 警告；构建未启用上游 TypeScript / ESLint checker。
应用后端体积约 596 MB，尚未做精简。

Redis 进程组退出修复是这次构建之后的增量变更；其构建与运行时复测见 `M1-RUNTIME.md`，不能自动沿用本节的提交级复建结论。
