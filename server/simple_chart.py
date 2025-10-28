#!/usr/bin/env python3
import sys
import json
import base64
import io

def create_simple_chart(data, chart_type, title):
    """Create a simple chart using ASCII art or basic HTML/SVG"""
    try:
        # For now, create a simple SVG chart
        if chart_type == "bar":
            return create_svg_bar_chart(data, title)
        elif chart_type == "pie":
            return create_svg_pie_chart(data, title)
        elif chart_type == "line":
            return create_svg_line_chart(data, title)
        else:
            return create_svg_bar_chart(data, title)
    except Exception as e:
        return None

def create_svg_bar_chart(data, title):
    """Create a simple SVG bar chart"""
    # Extract numeric and categorical data
    values = []
    labels = []
    
    for item in data:
        if 'habitantes' in item and item['habitantes']:
            values.append(int(item['habitantes']))
            labels.append(item.get('municipio', 'N/A'))
        elif 'conexiones' in item:
            values.append(int(item['conexiones']))
            labels.append(item.get('municipio', 'N/A'))
    
    if not values:
        return None
    
    # Basic SVG chart
    max_val = max(values)
    width = 600
    height = 400
    margin = 60
    bar_width = (width - 2 * margin) // len(values)
    
    svg = f'''<svg width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="{width}" height="{height}" fill="white"/>
    <text x="{width//2}" y="30" text-anchor="middle" font-size="16" font-weight="bold">{title}</text>
    '''
    
    # Draw bars
    for i, (label, value) in enumerate(zip(labels, values)):
        bar_height = (value / max_val) * (height - 2 * margin)
        x = margin + i * bar_width + bar_width * 0.1
        y = height - margin - bar_height
        
        svg += f'''
        <rect x="{x}" y="{y}" width="{bar_width * 0.8}" height="{bar_height}" 
              fill="#3b82f6" stroke="#1e40af" stroke-width="1"/>
        <text x="{x + bar_width * 0.4}" y="{height - margin + 15}" 
              text-anchor="middle" font-size="10">{label}</text>
        <text x="{x + bar_width * 0.4}" y="{y - 5}" 
              text-anchor="middle" font-size="9">{value:,}</text>
        '''
    
    svg += '</svg>'
    
    # Convert SVG to base64
    svg_bytes = svg.encode('utf-8')
    return base64.b64encode(svg_bytes).decode('utf-8')

def create_svg_pie_chart(data, title):
    """Create a simple SVG pie chart"""
    values = []
    labels = []
    
    for item in data:
        if 'habitantes' in item and item['habitantes']:
            values.append(int(item['habitantes']))
            labels.append(item.get('municipio', 'N/A'))
    
    if not values:
        return None
    
    total = sum(values)
    width = 400
    height = 400
    cx, cy = width // 2, height // 2
    radius = 120
    
    svg = f'''<svg width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="{width}" height="{height}" fill="white"/>
    <text x="{cx}" y="30" text-anchor="middle" font-size="16" font-weight="bold">{title}</text>
    '''
    
    colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6']
    start_angle = 0
    
    for i, (label, value) in enumerate(zip(labels, values)):
        angle = (value / total) * 360
        end_angle = start_angle + angle
        
        # Calculate arc path
        start_x = cx + radius * cos_deg(start_angle)
        start_y = cy + radius * sin_deg(start_angle)
        end_x = cx + radius * cos_deg(end_angle)
        end_y = cy + radius * sin_deg(end_angle)
        
        large_arc = 1 if angle > 180 else 0
        
        svg += f'''
        <path d="M {cx} {cy} L {start_x} {start_y} A {radius} {radius} 0 {large_arc} 1 {end_x} {end_y} Z"
              fill="{colors[i % len(colors)]}" stroke="white" stroke-width="2"/>
        '''
        
        # Add legend
        legend_y = 50 + i * 20
        svg += f'''
        <rect x="20" y="{legend_y}" width="15" height="15" fill="{colors[i % len(colors)]}"/>
        <text x="40" y="{legend_y + 12}" font-size="12">{label}: {value:,}</text>
        '''
        
        start_angle = end_angle
    
    svg += '</svg>'
    
    svg_bytes = svg.encode('utf-8')
    return base64.b64encode(svg_bytes).decode('utf-8')

def create_svg_line_chart(data, title):
    """Create a simple SVG line chart"""
    # For line chart, use date/time data if available
    return create_svg_bar_chart(data, title)  # Fallback to bar chart

def cos_deg(degrees):
    import math
    return math.cos(math.radians(degrees))

def sin_deg(degrees):
    import math
    return math.sin(math.radians(degrees))

if __name__ == "__main__":
    try:
        # Read input from command line arguments
        if len(sys.argv) < 4:
            print(json.dumps({"success": False, "error": "Missing arguments"}))
            sys.exit(1)
        
        data_json = sys.argv[1]
        chart_type = sys.argv[2]
        title = sys.argv[3]
        
        data = json.loads(data_json)
        chart_base64 = create_simple_chart(data, chart_type, title)
        
        if chart_base64:
            print(json.dumps({
                "success": True,
                "chart_base64": chart_base64,
                "chart_type": chart_type,
                "format": "svg"
            }))
        else:
            print(json.dumps({
                "success": False,
                "error": "Could not generate chart"
            }))
    
    except Exception as e:
        print(json.dumps({
            "success": False,
            "error": str(e)
        }))