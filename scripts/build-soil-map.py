"""Build static EthioSIS tiles from the public MoA-ATI 2019 GeoTIFF.
Usage: python scripts/build-soil-map.py path/to/ph.tif (numpy, rasterio, Pillow)
"""
from pathlib import Path
import gzip, sys
import numpy as np
import rasterio as rio
from rasterio.warp import reproject, transform_bounds, Resampling
from PIL import Image
out = Path(__file__).resolve().parents[1] / 'apps/web/public/ethiosis'
out.mkdir(exist_ok=True)
with rio.open(sys.argv[1]) as ds:
    assert ds.shape == (5123, 6494) and ds.transform == rio.Affine(250,0,1431250,0,-250,1132500)
    assert ds.crs == rio.CRS.from_string('+proj=laea +lat_0=5 +lon_0=20 +datum=WGS84 +units=m')
    raw = ds.read(1,masked=True)
    assert raw.min() > 0 and raw.max() <= 14
    values = np.rint(raw.filled(0)*100).astype('<u2')
    for y in range(0,ds.height,512):
        for x in range(0,ds.width,512):
            tile=np.zeros((512,512),dtype='<u2')
            block=values[y:y+512,x:x+512]
            tile[:block.shape[0],:block.shape[1]]=block
            (out / f'{x//512}-{y//512}.bin').write_bytes(gzip.compress(tile.tobytes(),mtime=0))
    # Lightweight overview only. Use original pixels for every numerical lookup.
    bounds=transform_bounds('EPSG:4326','EPSG:3857',32,3,49,15.5)
    preview=np.zeros((1200,1600),dtype=np.uint16)
    reproject(values,preview,src_transform=ds.transform,src_crs=ds.crs,dst_crs='EPSG:3857',
              dst_transform=rio.transform.from_bounds(*bounds,1600,1200),resampling=Resampling.nearest)
    colors=np.array([[0,0,0,0],[190,79,36,255],[220,164,49,255],[46,134,86,255],[70,103,166,255]],dtype='uint8')
    Image.fromarray(colors[np.digitize(preview,[1,550,650,751])]).save(out/'overview.png',optimize=True)
