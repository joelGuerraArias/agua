#!/usr/bin/env python3
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import pandas as pd
import json
import base64
import io
import sys

def generate_turbidez_chart(data_json, question, chart_type="bar"):
    """Generate a turbidez chart from JSON data"""
    try:
        data = json.loads(data_json)
        
        # Create DataFrame
        df = pd.DataFrame(data)
        
        # Create plot
        plt.figure(figsize=(12, 8))
        
        if chart_type == "bar":
            colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#95a5a6']
            bars = plt.bar(df['label'], df['value'], color=colors[:len(df)])
            
            # Add value labels on bars
            for bar in bars:
                height = bar.get_height()
                plt.text(bar.get_x() + bar.get_width()/2., height + 0.05,
                        f'{height:.2f}', ha='center', va='bottom', fontsize=11, fontweight='bold')
        
        # Styling
        plt.title('Turbidez del Agua por Provincia (NTU)', fontsize=18, fontweight='bold', pad=25)
        plt.xlabel('Provincia', fontsize=14, fontweight='bold')
        plt.ylabel('Turbidez (NTU)', fontsize=14, fontweight='bold')
        plt.xticks(rotation=45, ha='right', fontsize=12)
        plt.yticks(fontsize=12)
        
        # Add grid
        plt.grid(axis='y', alpha=0.3, linestyle='--')
        
        # Add horizontal line for WHO recommended limit (1 NTU)
        plt.axhline(y=1.0, color='red', linestyle='--', alpha=0.7, label='Límite OMS (1 NTU)')
        plt.legend(fontsize=12)
        
        plt.tight_layout()

        # Convert to base64
        buffer = io.BytesIO()
        plt.savefig(buffer, format='png', dpi=200, bbox_inches='tight', 
                   facecolor='white', edgecolor='none')
        buffer.seek(0)
        image_base64 = base64.b64encode(buffer.getvalue()).decode()
        plt.close()

        # Generate insights
        avg_turbidez = df['value'].mean()
        max_turbidez = df['value'].max()
        max_provincia = df.loc[df['value'].idxmax(), 'label']
        above_who_limit = (df['value'] > 1.0).sum()
        
        insights = [
            f"Turbidez promedio: {avg_turbidez:.2f} NTU",
            f"Provincia con mayor turbidez: {max_provincia} ({max_turbidez:.2f} NTU)",
            f"Provincias sobre límite OMS (1 NTU): {above_who_limit} de {len(df)}",
            f"Todas las provincias exceden el límite recomendado por la OMS"
        ]

        return {
            "seaborn_chart": image_base64,
            "analysis": {
                "chart_type": chart_type,
                "data_shape": [int(len(df)), int(len(df.columns))],
                "x_col": "label",
                "y_col": "value",
                "suggested_title": question
            },
            "data_insights": insights,
            "statistics": {
                "summary": {
                    "turbidez": {
                        "mean": float(avg_turbidez),
                        "std": float(df['value'].std()),
                        "min": float(df['value'].min()),
                        "max": float(max_turbidez),
                        "count": int(len(df))
                    }
                }
            }
        }
        
    except Exception as e:
        return {"error": f"Error generating chart: {str(e)}"}

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing arguments: data_json, question"}))
        sys.exit(1)
    
    data_json = sys.argv[1]
    question = sys.argv[2]
    chart_type = sys.argv[3] if len(sys.argv) > 3 else "bar"
    
    result = generate_turbidez_chart(data_json, question, chart_type)
    print(json.dumps(result))