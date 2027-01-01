#!/usr/bin/env bash
# The sheets of 1 Jan -> 32 px icons. Usage: bash build.sh <dir with iconen1-*.png sheets> <out dir>   (numpy lives in pixel-hotel-team/bladen/.venv)
SHEETS=$1; OUT=$2; B=/c/Users/ajren/pixel-hotel-team/bladen; W=$(cygpath -m "$(cd "$(dirname "$0")" && pwd)")
k(){ n=$1; shift; $B/.venv/Scripts/python -I $W/sheet-to-icons.py $SHEETS/iconen1-$n.png 3 2 $OUT "$@" --holes=bucket,bucket_full,chest_hinge,rusty_buckle,harbour_cutlass --green=woodland_axe,boar_spear --nogrid=iron_axe "${EXTRA[@]}"; }
k zwaarden starter_sword copper_sword iron_sword mithril_sword tavern_sword harbour_cutlass
k bijlen starter_axe copper_axe iron_axe steel_axe woodland_axe bearded_axe
k houwelen starter_pickaxe copper_pickaxe iron_pickaxe steel_pickaxe oak_cudgel boar_spear
k scheppen copper_shovel iron_shovel steel_shovel starter_net bucket bucket_full
k wapens winged_spear flanged_mace thorn_mace gravemoon_axe health_potion cave_salt
k harnas leather_armor iron_armor mithril_armor coal chest_hinge rusty_buckle
EXTRA=(--ramp=mithril_armor:195-235:124e89,0099db,2ce8f5,ffffff)
k ronde2 starter_axe steel_axe starter_pickaxe starter_net mithril_armor crystal
J='290-345:450030>68386c,90005f>b55088,ff1090>ff0044,ffb0e0>f6757a,ffffff>ffffff'
EXTRA=("--ramp=gold_nugget:20-62:b05000>d77643,f09800>feae34,ffd010>fee761,ffffff>ffffff" "--ramp=jewel_a:$J" "--ramp=jewel_b:$J" "--ramp=jewel_c:$J" "--ramp=jewel_d:$J" --ramp=crypt_shard:215-290:181425,262b44,68386c,b55088)
k juweel jewel_a jewel_b jewel_c jewel_d crypt_shard gold_nugget
