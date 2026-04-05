const express = require('express');
const axios = require('axios');
const { successResponse, errorResponse } = require('../utils/response');

const router = express.Router();

// 高德地图API配置
const AMAP_KEY = '6320ab0248b4a97e2ce2c4e0d4069109';
const AMAP_GEOCODE_URL = 'https://restapi.amap.com/v3/geocode/regeo';

// 逆地理编码：根据经纬度获取地址
router.post('/reverse', async (req, res) => {
  try {
    const { lng, lat } = req.body;
    
    if (!lng || !lat) {
      return res.status(400).json(errorResponse('请提供经纬度参数'));
    }
    
    // 调用高德地图逆地理编码API
    const response = await axios.get(AMAP_GEOCODE_URL, {
      params: {
        key: AMAP_KEY,
        location: `${lng},${lat}`,
        output: 'JSON',
        radius: 1000,
        extensions: 'base'
      }
    });
    
    const data = response.data;
    
    if (data.status === '1' && data.regeocode) {
      const address = data.regeocode.formattedAddress;
      const addressComponent = data.regeocode.addressComponent;
      
      res.json(successResponse({
        address: address,
        province: addressComponent.province,
        city: addressComponent.city || addressComponent.province,
        district: addressComponent.district,
        township: addressComponent.township,
        street: addressComponent.streetNumber.street,
        streetNumber: addressComponent.streetNumber.number,
        location: {
          lng: parseFloat(lng),
          lat: parseFloat(lat)
        }
      }));
    } else {
      res.status(500).json(errorResponse('逆地理编码失败：' + (data.info || '未知错误')));
    }
  } catch (error) {
    console.error('逆地理编码API错误:', error);
    
    if (error.response) {
      // 高德地图API返回错误
      res.status(error.response.status).json(errorResponse('高德地图API错误：' + error.response.data.info));
    } else if (error.request) {
      // 请求发送但无响应
      res.status(503).json(errorResponse('逆地理编码服务不可用'));
    } else {
      // 其他错误
      res.status(500).json(errorResponse('逆地理编码失败'));
    }
  }
});

// 地理编码：根据地址获取经纬度
router.post('/forward', async (req, res) => {
  try {
    const { address, city } = req.body;
    
    if (!address) {
      return res.status(400).json(errorResponse('请提供地址参数'));
    }
    
    // 调用高德地图地理编码API
    const response = await axios.get('https://restapi.amap.com/v3/geocode/geo', {
      params: {
        key: AMAP_KEY,
        address: address,
        city: city || '',
        output: 'JSON'
      }
    });
    
    const data = response.data;
    
    if (data.status === '1' && data.geocodes && data.geocodes.length > 0) {
      const geocode = data.geocodes[0];
      const [lng, lat] = geocode.location.split(',');
      
      res.json(successResponse({
        address: geocode.formatted_address,
        location: {
          lng: parseFloat(lng),
          lat: parseFloat(lat)
        },
        level: geocode.level,
        province: geocode.province,
        city: geocode.city,
        district: geocode.district
      }));
    } else {
      res.status(404).json(errorResponse('地址解析失败：' + (data.info || '未找到匹配的地址')));
    }
  } catch (error) {
    console.error('地理编码API错误:', error);
    res.status(500).json(errorResponse('地理编码失败'));
  }
});

module.exports = router;
