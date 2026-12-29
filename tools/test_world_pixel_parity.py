import unittest
from PIL import Image
from world_pixel_parity import parity,tree_states_equal
class PetalParity(unittest.TestCase):
    def setUp(self):
        self.w,self.h,self.d=709,775,2
        self.box=[20,319.984375,210.984375,195.984375]
        self.petals=[{'x':70.,'y':154.,'visible':True,'alpha':.7,'angle':.9}]
        u=min((self.w-2*max(8,min(26,self.w*.012)))/1344,self.h/862)
        wx=self.box[0]+70*self.box[2]/260;wy=self.box[1]+154*self.box[3]/241
        self.px=int((self.w/2+(wx-672)*u)*2);self.py=int((self.h/2+(wy-378)*u)*2)
    def check(self,points,petals=None):
        im=Image.new('RGB',(self.w*2,self.h*2))
        for x,y,v in points:im.putpixel((x,y),(v,v,v))
        return parity(im,[self.w,self.h,self.d],self.box,self.petals if petals is None else petals)
    def test_native_petal_only(self):
        r=self.check([(self.px,self.py,11)])
        self.assertTrue(r['accepted']);self.assertEqual(r['peak'],11);self.assertEqual(r['outliersOver5'],1)
        self.assertFalse(self.check([(self.px,self.py,13)])['accepted'])
        self.assertFalse(self.check([(self.px+25,self.py,8)])['accepted'])
        self.assertFalse(self.check([(self.px+i,self.py,8)for i in range(5)])['accepted'])
        self.assertFalse(self.check([(self.px,self.py,8)],[{**self.petals[0],'visible':False}])['accepted'])
        self.assertFalse(self.check([(self.px,self.py,8)],[{**self.petals[0],'alpha':0}])['accepted'])
        self.assertTrue(self.check([(0,0,5)])['accepted'])
    def test_states(self):
        self.assertTrue(tree_states_equal(self.petals,self.petals))
        self.assertFalse(tree_states_equal(self.petals,[{**self.petals[0],'x':71}]))
if __name__=='__main__':unittest.main()
