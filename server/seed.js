export const EXCHANGE_RATE = 4000; // 1 USD = 4,000 KHR

export const DELIVERY_METHODS = [
  {
    id: 'phnom_penh_express',
    name: 'ដឹកជញ្ជូនរហ័សក្នុងក្រុង (Grab / Nham24)',
    carrier: 'Grab / Nham24 Express',
    fee: 1.5,
    estimatedTime: '១ - ២ ម៉ោង (ក្នុងក្រុងភ្នំពេញ)',
    badge: 'រហ័សទាន់ចិត្ត',
  },
  {
    id: 'province_courier',
    name: 'ដឹកជញ្ជូនតាមខេត្ត (វីរៈប៊ុនថាំ / J&T)',
    carrier: 'Virak Buntham / J&T Express',
    fee: 2.5,
    estimatedTime: '១ - ២ ថ្ងៃ (២៥ ខេត្ត-ក្រុង)',
    badge: 'ទូទាំងប្រទេស',
  },
  {
    id: 'self_pickup',
    name: 'មកទទួលដោយខ្លួនឯងនៅហាង',
    carrier: 'ទទួលផ្ទាល់នៅទីតាំងហាង',
    fee: 0,
    estimatedTime: 'ត្រៀមរួចរាល់ក្នុង ៣០ នាទី',
    badge: 'ឥតគិតថ្លៃ',
  },
];

export const CATEGORIES = [
  { id: 'all', label: 'ទាំងអស់', icon: 'Sparkles' },
  { id: 'khmer_craft', label: 'ផលិតផលខ្មែរ', icon: 'Crown' },
  { id: 'fashion', label: 'សម្លៀកបំពាក់', icon: 'Shirt' },
  { id: 'electronics', label: 'អេឡិចត្រូនិច', icon: 'Headphones' },
  { id: 'beauty', label: 'គ្រឿងសម្អាង', icon: 'Heart' },
  { id: 'home', label: 'គ្រឿងប្រើប្រាស់ផ្ទះ', icon: 'Home' },
  { id: 'food', label: 'អាហារ & ភេសជ្ជៈ', icon: 'Coffee' },
];
