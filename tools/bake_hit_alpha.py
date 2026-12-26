"""Generate a compact, lossless source-alpha indexes for prepared interaction furniture."""
from hit_alpha_integrity import ROOT,DEST,generate,verify_hit_alpha
if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--verify',action='store_true');a=p.parse_args()
    if a.verify:
        verify_hit_alpha();print('Prepared furniture source alpha verified')
    else:(ROOT/DEST).write_text(generate())
