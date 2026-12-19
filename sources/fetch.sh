#!/usr/bin/env bash
# Downloads the papers behind the courses into sources/papers/.
# The seven with a Creative Commons license are committed. The others are under
# arXiv's or USENIX's own terms, which do not allow republishing them in this
# public repository, so they are fetched here and ignored by git.
#   bash sources/fetch.sh
set -euo pipefail
cd "$(dirname "$0")/papers"
get() { [ -s "$1.pdf" ] || curl -sSL -o "$1.pdf" "$2"; echo "ok  $1.pdf"; }
get attention-is-all-you-need https://arxiv.org/pdf/1706.03762
get orca                      https://www.usenix.org/system/files/osdi22-yu.pdf
get sparsely-gated-moe        https://arxiv.org/pdf/1701.06538
get gshard                    https://arxiv.org/pdf/2006.16668
get switch-transformers       https://arxiv.org/pdf/2101.03961
get word2vec                  https://arxiv.org/pdf/1301.3781
get rag                       https://arxiv.org/pdf/2005.11401
get leiden                    https://arxiv.org/pdf/1810.08473
# Committed, listed so a fresh checkout can re-download them too.
get paged-attention           https://arxiv.org/pdf/2309.06180
get mixtral                   https://arxiv.org/pdf/2401.04088
get linguistic-regularities   https://aclanthology.org/N13-1090.pdf
get sentence-bert             https://arxiv.org/pdf/1908.10084
get react                     https://arxiv.org/pdf/2210.03629
get swe-agent                 https://arxiv.org/pdf/2405.15793
get graphrag                  https://arxiv.org/pdf/2404.16130v2
get evolution-strategies      https://arxiv.org/pdf/1703.03864
get adam                      https://arxiv.org/pdf/1412.6980
get nucleus-sampling          https://arxiv.org/pdf/1904.09751
# CC BY 4.0, but 56 MB: fetched here, not committed.
get florence-2                https://arxiv.org/pdf/2311.06242v1
get artificial-life-of-plants https://web.cs.swarthmore.edu/~adanner/cs40/docs/l-sys.sig95.pdf
# Rapier user guide pages, for physics-engine.md, not committed.
for p in integration_parameters simulation_structures getting_started_js rigid_bodies colliders joints common_mistakes determinism; do f="rapier-$p.html"; [ -s "$f" ] || curl -sSL -o "$f" "https://rapier.rs/docs/user_guides/javascript/$p"; echo "ok  $f"; done
# Web pages, cited by angular-change-detection.md and read online, not downloaded:
#   https://angular.dev/best-practices/runtime-performance  https://angular.dev/best-practices/skipping-subtrees
#   https://angular.dev/best-practices/zone-pollution  https://angular.dev/guide/zoneless  https://angular.dev/guide/signals
#   https://angular.dev/api/core/ChangeDetectionStrategy  https://angular.dev/api/core/ChangeDetectorRef
# For the attention explainer, under arXiv's own terms: fetched, not committed.
get multi-query               https://arxiv.org/pdf/1911.02150
get gqa                       https://arxiv.org/pdf/2305.13245
get mistral-7b                https://arxiv.org/pdf/2310.06825
get gemma-2                   https://arxiv.org/pdf/2408.00118
get deepseek-v2               https://arxiv.org/pdf/2405.04434
get mamba-2                   https://arxiv.org/pdf/2405.21060
get jamba                     https://arxiv.org/pdf/2403.19887
# For the looped transformer explainer, under arXiv's own terms: fetched, not committed.
get dory                      https://arxiv.org/pdf/2611.03998
get universal-transformers    https://arxiv.org/pdf/1807.03819
get recurrent-depth           https://arxiv.org/pdf/2502.05171
get ouro                      https://arxiv.org/pdf/2510.25741
get latent-thoughts           https://arxiv.org/pdf/2502.17416
# For the neural networks explainer, not committed: a 1986 scan from the
# author's page, the online chapter of a book under copyright, and an arXiv paper.
get backprop                  https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf
get rethinking-generalization https://arxiv.org/pdf/1611.03530
[ -s deep-learning-ch6.html ] || curl -sSL -o deep-learning-ch6.html https://www.deeplearningbook.org/contents/mlp.html; echo "ok  deep-learning-ch6.html"
