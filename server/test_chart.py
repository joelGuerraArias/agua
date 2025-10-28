#!/usr/bin/env python3
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns
import json
import base64
import io
import sys

def test_chart_generation():
    """Test basic chart generation functionality"""
    try:
        # Test data for turbidez
        test_data = [
            {'label': 'Azua', 'value': 2.74},
            {'label': 'Bahoruco', 'value': 2.8},
            {'label': 'Barahona', 'value': 4.11},
            {'label': 'Dajabón', 'value': 4.82},
            {'label': 'Duarte', 'value': 3.78}
        ]

        # Create DataFrame
        df = pd.DataFrame(test_data)
        
        # Create plot
        plt.figure(figsize=(10, 6))
        bars = plt.bar(df['label'], df['value'], color=['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6'])
        
        # Styling
        plt.title('Turbidez del Agua por Provincia', fontsize=16, fontweight='bold', pad=20)
        plt.xlabel('Provincia', fontsize=12)
        plt.ylabel('Turbidez (NTU)', fontsize=12)
        plt.xticks(rotation=45, ha='right')
        
        # Add value labels on bars
        for bar in bars:
            height = bar.get_height()
            plt.text(bar.get_x() + bar.get_width()/2., height + 0.05,
                    f'{height:.2f}', ha='center', va='bottom', fontsize=10)
        
        plt.grid(axis='y', alpha=0.3)
        plt.tight_layout()

        # Convert to base64
        buffer = io.BytesIO()
        plt.savefig(buffer, format='png', dpi=150, bbox_inches='tight', 
                   facecolor='white', edgecolor='none')
        buffer.seek(0)
        image_base64 = base64.b64encode(buffer.getvalue()).decode()
        plt.close()

        return {
            "success": True,
            "chart": image_base64,
            "data_points": len(test_data),
            "chart_type": "bar",
            "title": "Turbidez del Agua por Provincia"
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    result = test_chart_generation()
    print(json.dumps(result))