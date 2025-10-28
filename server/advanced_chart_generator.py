import matplotlib.pyplot as plt
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
import seaborn as sns
import numpy as np
import json
import base64
import io
import sys
from typing import Dict, List, Any, Optional

class AdvancedChartGenerator:
    def __init__(self):
        # Configure matplotlib for headless operation
        plt.switch_backend('Agg')
        plt.style.use('seaborn-v0_8')
        
        # Set up seaborn style
        sns.set_palette("husl")
        sns.set_style("whitegrid")
        
        # Color palettes for different chart types
        self.color_palettes = {
            'default': ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c'],
            'professional': ['#2c3e50', '#34495e', '#7f8c8d', '#95a5a6', '#bdc3c7', '#ecf0f1'],
            'vibrant': ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6', '#e67e22']
        }

    def analyze_data_for_chart(self, data: List[Dict], question: str) -> Dict[str, Any]:
        """
        Analyze data and question to determine the best chart type and configuration
        """
        if not data:
            return {"error": "No data provided"}
        
        try:
            df = pd.DataFrame(data)
            question_lower = question.lower()
            
            # Determine chart type based on question keywords
            chart_type = "bar"
            if any(word in question_lower for word in ["trend", "time", "temporal", "evol", "cambio", "línea", "linea"]):
                chart_type = "line"
            elif any(word in question_lower for word in ["distribu", "proporc", "porcentaje", "%", "circular", "pastel"]):
                chart_type = "pie"
            elif any(word in question_lower for word in ["scatter", "correlac", "relac", "dispersión", "dispersion"]):
                chart_type = "scatter"
            elif any(word in question_lower for word in ["histogram", "frecuenc", "densidad"]):
                chart_type = "histogram"
            elif any(word in question_lower for word in ["heatmap", "calor", "correlación", "matriz"]):
                chart_type = "heatmap"
            elif any(word in question_lower for word in ["box", "violin", "outlier", "distribución"]):
                chart_type = "box"
            
            # Find numeric and categorical columns
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            categorical_cols = df.select_dtypes(include=['object', 'string']).columns.tolist()
            
            # Convert string numbers to numeric if possible
            for col in categorical_cols.copy():
                try:
                    df[col] = pd.to_numeric(df[col], errors='ignore')
                    if df[col].dtype in ['int64', 'float64']:
                        numeric_cols.append(col)
                        categorical_cols.remove(col)
                except:
                    pass

            # Determine best columns for visualization
            x_col = None
            y_col = None
            
            if len(categorical_cols) > 0 and len(numeric_cols) > 0:
                x_col = categorical_cols[0]
                y_col = numeric_cols[0]
            elif len(numeric_cols) >= 2:
                x_col = numeric_cols[0]
                y_col = numeric_cols[1]
            elif len(categorical_cols) >= 2:
                x_col = categorical_cols[0]
                y_col = categorical_cols[1]
                
            return {
                "chart_type": chart_type,
                "x_col": x_col,
                "y_col": y_col,
                "numeric_cols": numeric_cols,
                "categorical_cols": categorical_cols,
                "data_shape": df.shape,
                "suggested_title": f"Análisis de {question}"
            }
        except Exception as e:
            return {"error": f"Error analyzing data: {str(e)}"}

    def generate_seaborn_chart(self, data: List[Dict], chart_type: str, title: str, x_col: str = None, y_col: str = None) -> str:
        """
        Generate a chart using Seaborn and return base64 encoded image - COMPLETELY GENERIC
        """
        try:
            df = pd.DataFrame(data)
            
            # Auto-detect columns if not provided
            if not x_col or not y_col:
                if 'label' in df.columns and 'value' in df.columns:
                    x_col = 'label'
                    y_col = 'value'
                else:
                    # Auto-detect: categorical column for x, numeric for y
                    categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
                    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
                    
                    x_col = categorical_cols[0] if categorical_cols else df.columns[0]
                    y_col = numeric_cols[0] if numeric_cols else df.columns[1] if len(df.columns) > 1 else df.columns[0]
            
            # Create figure with proper size
            plt.figure(figsize=(19.2, 12.8))
            
            if chart_type == "bar":
                # Generic bar chart
                if df[x_col].dtype == 'object':
                    agg_data = df.groupby(x_col)[y_col].sum().reset_index()
                    sns.barplot(data=agg_data, x=x_col, y=y_col, hue=x_col, palette="viridis", legend=False)
                    plt.xticks(rotation=45, ha='right')
                else:
                    sns.barplot(data=df, x=x_col, y=y_col, hue=x_col, palette="viridis", legend=False)
                    
            elif chart_type == "line":
                sns.lineplot(data=df, x=x_col, y=y_col, marker='o', linewidth=2)
                plt.xticks(rotation=45, ha='right')
                
            elif chart_type == "scatter":
                sns.scatterplot(data=df, x=x_col, y=y_col, s=100, alpha=0.7)
                
            elif chart_type == "histogram" and y_col:
                sns.histplot(data=df, x=y_col, bins=20, kde=True)
                
            elif chart_type == "box" and y_col:
                if x_col:
                    sns.boxplot(data=df, x=x_col, y=y_col)
                    plt.xticks(rotation=45, ha='right')
                else:
                    sns.boxplot(data=df, y=y_col)
                    
            elif chart_type == "heatmap":
                # Select only numeric columns for heatmap
                numeric_df = df.select_dtypes(include=[np.number])
                if not numeric_df.empty:
                    correlation_matrix = numeric_df.corr()
                    sns.heatmap(correlation_matrix, annot=True, cmap='coolwarm', center=0)
                else:
                    return {"error": "No numeric data available for heatmap"}
            else:
                # Default to bar chart with first available columns
                if len(df.columns) >= 2:
                    col1, col2 = df.columns[0], df.columns[1]
                    sns.barplot(data=df, x=col1, y=col2, palette="viridis")
                    plt.xticks(rotation=45, ha='right')
                else:
                    return {"error": "Insufficient data columns"}
            
            # Generate dynamic title and labels based on actual data
            dynamic_title = title
            if data and len(data) > 0:
                category = data[0].get('category', y_col) if data[0] else y_col
                unit = data[0].get('unit', '') if data[0] else ''
                if category and unit:
                    dynamic_title = f"{category} ({unit})"
                elif category:
                    dynamic_title = f"Análisis de {category}"
            
            plt.title(dynamic_title, fontsize=32, fontweight='bold', pad=40)
            
            # Dynamic axis labels
            x_label = x_col if x_col else 'Categoría'
            y_label = y_col if y_col else 'Valor'
            if data and len(data) > 0:
                if data[0].get('unit'):
                    y_label = f"{data[0].get('category', y_col)} ({data[0].get('unit')})"
                elif data[0].get('category'):
                    y_label = data[0].get('category', y_col)
            
            plt.xlabel(x_label, fontsize=24)
            plt.ylabel(y_label, fontsize=24)
            plt.tight_layout()
            
            # Convert to base64
            buffer = io.BytesIO()
            plt.savefig(buffer, format='png', dpi=300, bbox_inches='tight')
            buffer.seek(0)
            image_base64 = base64.b64encode(buffer.getvalue()).decode()
            plt.close()
            
            return image_base64
            
        except Exception as e:
            plt.close()
            return {"error": f"Error generating Seaborn chart: {str(e)}"}

    def generate_plotly_chart(self, data: List[Dict], chart_type: str, title: str, x_col: str = None, y_col: str = None) -> Dict:
        """
        Generate an interactive chart using Plotly and return JSON - COMPLETELY GENERIC
        """
        try:
            df = pd.DataFrame(data)
            
            # Auto-detect columns if not provided
            if not x_col or not y_col:
                if 'label' in df.columns and 'value' in df.columns:
                    x_col = 'label'
                    y_col = 'value'
                else:
                    # Auto-detect: categorical column for x, numeric for y
                    categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
                    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
                    
                    x_col = categorical_cols[0] if categorical_cols else df.columns[0]
                    y_col = numeric_cols[0] if numeric_cols else df.columns[1] if len(df.columns) > 1 else df.columns[0]
            
            # Generate dynamic title based on actual data
            dynamic_title = title
            if data and len(data) > 0:
                category = data[0].get('category', y_col) if data[0] else y_col
                unit = data[0].get('unit', '') if data[0] else ''
                if category and unit:
                    dynamic_title = f"{category} ({unit})"
                elif category:
                    dynamic_title = f"Análisis de {category}"
            
            if chart_type == "bar":
                if df[x_col].dtype == 'object':
                    agg_data = df.groupby(x_col)[y_col].sum().reset_index()
                    fig = px.bar(agg_data, x=x_col, y=y_col, title=dynamic_title,
                               color=y_col, color_continuous_scale='viridis')
                else:
                    fig = px.bar(df, x=x_col, y=y_col, title=dynamic_title)
                    
            elif chart_type == "line" and x_col and y_col:
                fig = px.line(df, x=x_col, y=y_col, title=title, markers=True)
                
            elif chart_type == "scatter" and x_col and y_col:
                fig = px.scatter(df, x=x_col, y=y_col, title=title, size_max=60)
                
            elif chart_type == "pie" and x_col and y_col:
                if df[x_col].dtype == 'object':
                    agg_data = df.groupby(x_col)[y_col].sum().reset_index()
                    fig = px.pie(agg_data, values=y_col, names=x_col, title=title)
                else:
                    fig = px.pie(df, values=y_col, names=x_col, title=title)
                    
            elif chart_type == "histogram" and y_col:
                fig = px.histogram(df, x=y_col, title=title, nbins=20)
                
            elif chart_type == "box" and y_col:
                if x_col:
                    fig = px.box(df, x=x_col, y=y_col, title=title)
                else:
                    fig = px.box(df, y=y_col, title=title)
                    
            elif chart_type == "heatmap":
                numeric_df = df.select_dtypes(include=[np.number])
                if not numeric_df.empty:
                    correlation_matrix = numeric_df.corr()
                    fig = px.imshow(correlation_matrix, title=title, aspect="auto",
                                  color_continuous_scale='RdBu_r')
                else:
                    return {"error": "No numeric data available for heatmap"}
            else:
                # Default to bar chart
                if len(df.columns) >= 2:
                    col1, col2 = df.columns[0], df.columns[1]
                    fig = px.bar(df, x=col1, y=col2, title=title)
                else:
                    return {"error": "Insufficient data columns"}
            
            # Update layout for better appearance
            fig.update_layout(
                font=dict(size=12),
                title_font_size=16,
                showlegend=True,
                height=600,
                margin=dict(l=50, r=50, t=80, b=50)
            )
            
            return json.loads(fig.to_json())
            
        except Exception as e:
            return {"error": f"Error generating Plotly chart: {str(e)}"}

    def generate_comprehensive_analysis(self, data: List[Dict], question: str) -> Dict[str, Any]:
        """
        Generate a comprehensive analysis with multiple visualizations
        """
        try:
            analysis = self.analyze_data_for_chart(data, question)
            if "error" in analysis:
                return analysis
            
            chart_type = analysis["chart_type"]
            x_col = analysis["x_col"]
            y_col = analysis["y_col"]
            title = analysis["suggested_title"]
            
            # Generate Seaborn chart
            seaborn_chart = self.generate_seaborn_chart(data, chart_type, title, x_col, y_col)
            
            # Generate Plotly chart
            plotly_chart = self.generate_plotly_chart(data, chart_type, title, x_col, y_col)
            
            # Generate basic statistics
            df = pd.DataFrame(data)
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            
            statistics = {}
            if numeric_cols:
                statistics = {
                    "summary": df[numeric_cols].describe().to_dict(),
                    "correlations": df[numeric_cols].corr().to_dict() if len(numeric_cols) > 1 else {},
                    "data_types": df.dtypes.to_dict()
                }
            
            return {
                "analysis": analysis,
                "seaborn_chart": seaborn_chart,
                "plotly_chart": plotly_chart,
                "statistics": statistics,
                "data_insights": self._generate_insights(df, question)
            }
            
        except Exception as e:
            return {"error": f"Error in comprehensive analysis: {str(e)}"}

    def _generate_insights(self, df: pd.DataFrame, question: str) -> List[str]:
        """
        Generate data insights based on the dataset
        """
        insights = []
        
        try:
            # Basic insights
            insights.append(f"Dataset contiene {len(df)} registros y {len(df.columns)} columnas")
            
            # Numeric insights
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            if numeric_cols:
                for col in numeric_cols[:3]:  # Limit to first 3 numeric columns
                    mean_val = df[col].mean()
                    max_val = df[col].max()
                    min_val = df[col].min()
                    insights.append(f"{col}: promedio {mean_val:.2f}, rango {min_val:.2f} - {max_val:.2f}")
            
            # Categorical insights
            categorical_cols = df.select_dtypes(include=['object', 'string']).columns.tolist()
            if categorical_cols:
                for col in categorical_cols[:2]:  # Limit to first 2 categorical columns
                    unique_count = df[col].nunique()
                    most_common = df[col].mode().iloc[0] if not df[col].mode().empty else "N/A"
                    insights.append(f"{col}: {unique_count} valores únicos, más común: {most_common}")
            
            return insights
            
        except Exception as e:
            return [f"Error generando insights: {str(e)}"]

def generate_chart_with_python(data_json: str, question: str, chart_type: str = "auto") -> str:
    """
    Main function to generate charts using Python libraries
    """
    try:
        data = json.loads(data_json)
        generator = AdvancedChartGenerator()
        
        if chart_type == "auto":
            result = generator.generate_comprehensive_analysis(data, question)
        else:
            # Generate specific chart type
            analysis = generator.analyze_data_for_chart(data, question)
            if "error" in analysis:
                return json.dumps(analysis)
            
            x_col = analysis.get("x_col")
            y_col = analysis.get("y_col")
            title = analysis.get("suggested_title", question)
            
            seaborn_chart = generator.generate_seaborn_chart(data, chart_type, title, x_col, y_col)
            plotly_chart = generator.generate_plotly_chart(data, chart_type, title, x_col, y_col)
            
            result = {
                "seaborn_chart": seaborn_chart,
                "plotly_chart": plotly_chart,
                "analysis": analysis
            }
        
        return json.dumps(result)
        
    except Exception as e:
        return json.dumps({"error": f"Error in chart generation: {str(e)}"})

if __name__ == "__main__":
    # Read arguments from command line
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing arguments: data_json, question"}))
        sys.exit(1)
    
    data_json = sys.argv[1]
    question = sys.argv[2]
    chart_type = sys.argv[3] if len(sys.argv) > 3 else "auto"
    
    result = generate_chart_with_python(data_json, question, chart_type)
    print(result)